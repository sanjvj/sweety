import { cachedReport, type ReportCache } from './report-cache.js';
import express from 'express';
import { Prisma, PrismaClient } from '@sweety/database';
import {
  entrySchema,
  listQuery,
  listResult,
  localDay,
  occupiedMessage,
  patchSchema,
  comparisonRange,
  reportInsights,
  periodRange,
  readingId,
  measurementSchema,
  localMinute,
  readingChanged,
  reportQuery,
  reportResult,
  statistics,
  summaryQuery,
  summaryResult,
  shiftDay,
  streakThrough,
  slots,
} from '@sweety/shared';
import { sessionFilter } from './auth.js';

class Problem extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
type PatientContext = {
  patientId: string;
  today: string;
  timezone: string;
  minute: string;
};
type Endpoint = (
  req: express.Request,
  res: express.Response,
  ctx: PatientContext,
) => Promise<void>;

function patientOnly(db: PrismaClient, endpoint: Endpoint): express.RequestHandler {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const session = await db.session.findFirst({
      where: sessionFilter(req),
      select: {
        user: {
          select: {
            patient: { select: { id: true } },
            doctor: { select: { id: true } },
            timezone: true,
          },
        },
      },
    });
    if (!session) {
      res.status(401).json({ message: 'Session expired. Sign in again.' });
      return;
    }
    const { patient, doctor, timezone } = session.user;
    if (!patient || doctor) {
      res.status(403).json({ message: 'Patient access required.' });
      return;
    }
    try {
      const now = new Date();
      await endpoint(req, res, {
        patientId: patient.id,
        timezone,
        today: localDay(timezone, now),
        minute: localMinute(timezone, now),
      });
    } catch (error) {
      if (error instanceof Problem) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        res
          .status(409)
          .json({ message: 'That slot was just recorded. Refresh your readings.' });
        return;
      }
      throw error;
    }
  };
}

export function serialize(row: Prisma.ReadingGetPayload<object>) {
  return entrySchema.parse({
    id: row.id,
    edited: row.edited,
    date: row.date.toISOString().slice(0, 10),
    slot: row.slot,
    value: row.value,
    time: row.time?.toISOString().slice(11, 16) ?? null,
    note: row.note,
  });
}
const orderBy: Prisma.ReadingOrderByWithRelationInput[] = [
  { date: 'desc' },
  { slot: 'asc' },
  { id: 'asc' },
];
function requireId(value: unknown) {
  const id = readingId.safeParse(value);
  if (!id.success) throw new Problem(400, 'Invalid reading ID.');
  return id.data;
}
async function owned(db: Prisma.TransactionClient, id: string, patientId: string) {
  const row = await db.reading.findFirst({ where: { id, patientId } });
  if (!row) throw new Problem(404, 'Reading not found.');
  return serialize(row);
}

async function mutate(
  tx: Prisma.TransactionClient,
  req: express.Request,
  { patientId, today, minute }: PatientContext,
) {
  const id = req.method === 'POST' ? null : requireId(req.params.id);
  // Serialize writes per patient. Only real changes invalidate reports and reviews.
  await tx.$queryRaw`SELECT id FROM "Patient" WHERE id = ${patientId}::uuid FOR UPDATE`;
  const invalidate = () =>
    tx.patient.update({
      where: { id: patientId },
      data: { reportRevision: { increment: 1 } },
    });
  const existing = id ? await owned(tx, id, patientId) : null;
  if (existing && req.method === 'DELETE') {
    await invalidate();
    await tx.reading.delete({ where: { id: existing.id, patientId } });
    return null;
  }
  if (!req.is('application/json')) throw new Problem(415, 'Send a JSON reading.');
  let input: unknown = req.body;
  if (existing) {
    const patch = patchSchema.safeParse(input);
    if (!patch.success)
      throw new Problem(400, patch.error.issues[0]?.message ?? 'Invalid changes.');
    const merged = { ...existing, ...patch.data };
    input = {
      date: merged.date,
      slot: merged.slot,
      value: merged.value,
      time: merged.time ?? undefined,
      note: merged.note ?? undefined,
    };
  }
  const parsed = measurementSchema(today, minute).safeParse(input);
  if (!parsed.success)
    throw new Problem(400, parsed.error.issues[0]?.message ?? 'Invalid reading.');
  const { date, slot, value, time, note } = parsed.data;
  const data = {
    date: new Date(date),
    slot,
    value,
    time: time ? new Date('1970-01-01T' + time + ':00Z') : null,
    note: note || null,
  };
  const occupied = await tx.reading.findMany({
    where: { patientId, date: data.date, ...(id ? { id: { not: id } } : {}) },
    select: { slot: true },
  });
  const conflict = occupiedMessage(
    occupied.map((r) => r.slot),
    slot,
  );
  if (conflict) throw new Problem(409, conflict);
  if (existing && !readingChanged(existing, parsed.data)) return existing;
  await invalidate();
  const row = id
    ? await tx.reading.update({
        where: { id, patientId },
        data: { ...data, fixture: false, edited: true },
      })
    : await tx.reading.create({ data: { patientId, ...data } });
  return serialize(row);
}

export function journal(db: PrismaClient, cache?: ReportCache): express.Router {
  const router = express.Router();
  const write = patientOnly(db, async (req, res, ctx) => {
    const result = await db.$transaction((tx) => mutate(tx, req, ctx));
    if (!result) {
      res.status(204).end();
      return;
    }
    res.status(req.method === 'POST' ? 201 : 200).json(result);
  });
  router.post('/readings', write);
  router.patch('/readings/:id', write);
  router.delete('/readings/:id', write);
  router.get(
    '/readings/summary',
    patientOnly(db, async (req, res, { patientId, today, timezone }) => {
      const parsed = summaryQuery.safeParse(req.query);
      if (!parsed.success) throw new Problem(400, 'Choose a valid date.');
      const date = parsed.data.date ?? today;
      if (date > today) throw new Problem(400, 'Date cannot be in the future.');
      const [rows, days] = await db.$transaction(
        [
          db.reading.findMany({
            where: {
              patientId,
              date: { gte: new Date(shiftDay(date, -6)), lte: new Date(date) },
            },
            orderBy,
          }),
          db.reading.groupBy({
            by: ['date'],
            orderBy: { date: 'desc' },
            where: { patientId, date: { lte: new Date(date) } },
            having: { slot: { _count: { equals: slots.length } } },
          }),
        ],
        { isolationLevel: 'RepeatableRead' },
      );
      const complete = new Set(days.map((row) => row.date.toISOString().slice(0, 10)));
      res.json(
        summaryResult.parse({
          today,
          timezone,
          date,
          week: rows.map(serialize),
          streak: streakThrough(date, complete),
        }),
      );
    }),
  );
  router.get(
    '/readings/:id',
    patientOnly(db, async (req, res, { patientId }) => {
      res.json(await owned(db, requireId(req.params.id), patientId));
    }),
  );
  router.get(
    '/readings',
    patientOnly(db, async (req, res, { patientId, today }) => {
      const query = listQuery.safeParse(req.query);
      if (!query.success) {
        const issue = query.error.issues[0];
        throw new Problem(
          400,
          issue?.code === 'custom'
            ? issue.message
            : 'Check the dates, slot and page settings.',
        );
      }
      const { from, to, slot, page, limit } = query.data;
      const where = {
        patientId,
        ...(slot ? { slot } : {}),
        date: {
          ...(from ? { gte: new Date(from) } : {}),
          ...(to ? { lte: new Date(to) } : {}),
        },
      };
      const [total, rows] = await db.$transaction(
        [
          db.reading.count({ where }),
          db.reading.findMany({ where, orderBy, take: limit, skip: (page - 1) * limit }),
        ],
        { isolationLevel: 'RepeatableRead' },
      );
      res.json(
        listResult.parse({ today, page, limit, total, items: rows.map(serialize) }),
      );
    }),
  );
  router.get(
    '/reports',
    patientOnly(db, async (req, res, { patientId, today }) => {
      const parsed = reportQuery.safeParse(req.query);
      if (!parsed.success)
        throw new Problem(400, 'Choose a valid report date and period.');
      const { date, period } = parsed.data;
      if (date > today) throw new Problem(400, 'Date cannot be in the future.');
      res.json(
        await db.$transaction((tx) => readReport(tx, patientId, date, period, cache), {
          isolationLevel: 'RepeatableRead',
        }),
      );
    }),
  );
  return router;
}

export async function readReport(
  db: Prisma.TransactionClient,
  patientId: string,
  date: string,
  period: Parameters<typeof periodRange>[1],
  cache?: ReportCache,
) {
  // Read the revision and rows in the same database snapshot. A concurrent edit
  // advances the revision, so this result can never overwrite the newer key.
  const patient = await db.patient.findUniqueOrThrow({
    where: { id: patientId },
    select: {
      reportRevision: true,
      user: { select: { createdAt: true, demoKey: true, timezone: true } },
    },
  });
  const { timezone, demoKey } = patient.user;
  const today = localDay(timezone);
  return cachedReport(
    cache,
    {
      patientId,
      revision: patient.reportRevision,
      demo: demoKey !== null,
      timezone,
      today,
      date,
      period,
    },
    async () => {
      const range = periodRange(date, period);
      const readings = (
        await db.reading.findMany({
          where: {
            patientId,
            date: { gte: new Date(range.start), lte: new Date(range.end) },
          },
          orderBy,
        })
      ).map(serialize);
      const comparison = comparisonRange(date, period);
      const prior = await db.reading.findMany({
        where: {
          patientId,
          date: { gte: new Date(comparison.start), lte: new Date(comparison.end) },
        },
        select: { value: true },
      });
      const first = await db.reading.findFirst({
        where: { patientId },
        orderBy: { date: 'asc' },
        select: { date: true },
      });
      const insights = reportInsights(
        readings,
        prior,
        localDay(timezone, patient.user.createdAt),
        first?.date.toISOString().slice(0, 10),
        today,
        range,
      );
      return reportResult.parse({
        ...range,
        period,
        readings,
        insights,
        ...statistics(readings),
      });
    },
  );
}

import type { ReportCache } from './report-cache.js';
import { notifyCare } from './inbox.js';
import { inbox, markRead, reminderProfile, reminderSettings } from '@sweety/shared';
import express from 'express';
import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@sweety/database';
import {
  active,
  canReview,
  reviewCommand,
  clearReview,
  shiftDay,
  needsReview,
  careList,
  decision,
  localDay,
  readingId,
  reportQuery,
  requestAccess,
  transition,
} from '@sweety/shared';
import { digest } from './auth.js';
import { readReport, serialize } from './journal.js';

export function care(db: PrismaClient, cache?: ReportCache): express.Router {
  const router = express.Router();
  router.use(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const fail = (status: number, message: string) => {
      res.status(status).json({ message });
    };
    const session = await db.session.findFirst({
      where: { digest: digest(req), expiresAt: { gt: new Date() } },
      select: {
        user: {
          select: {
            id: true,
            timezone: true,
            demoKey: true,
            doctor: true,
            patient: true,
          },
        },
      },
    });
    if (!session) return fail(401, 'Sign in again.');
    const { id, doctor, patient, demoKey } = session.user;
    if (Boolean(doctor) === Boolean(patient)) return fail(403, 'Invalid account.');
    if (req.path === '/reminder') {
      if (!patient) return fail(403, 'Patient account required.');
      if (req.method === 'GET') {
        res.json(
          reminderProfile.parse({
            reminderEnabled: patient.reminderEnabled,
            reminderTime: patient.reminderTime,
            timezone: session.user.timezone,
          }),
        );
        return;
      }
      const input = reminderSettings.safeParse(req.body);
      if (req.method !== 'POST' || !req.is('application/json') || !input.success)
        return fail(400, 'Choose a valid daily time.');
      await db.patient.update({ where: { id }, data: input.data });
      res.status(204).end();
      return;
    }
    if (req.path === '/notifications') {
      const now = new Date();
      const where = { recipientId: id, visibleAt: { lte: now } };
      if (req.method === 'GET') {
        const rows = await db.notification.findMany({
          where,
          orderBy: [{ visibleAt: 'desc' }, { id: 'desc' }],
          include: {
            grant: {
              select: {
                version: true,
                reviewId: true,
                reviewedAt: true,
                temporary: true,
                status: true,
                expiresAt: true,
                doctor: { select: { user: { select: { name: true } } } },
                patient: { select: { code: true, user: { select: { name: true } } } },
              },
            },
          },
        });
        res.json(
          inbox.parse(
            rows.map((row) => {
              const g = row.grant;
              if (!g)
                return {
                  id: row.id,
                  kind: row.kind,
                  at: row.visibleAt.toISOString(),
                  read: !!row.readAt,
                  date: row.reminderDate?.toISOString().slice(0, 10),
                };
              const valid = active(g, now);
              const currentReview =
                valid &&
                row.version === g.reviewId &&
                row.kind === (g.reviewedAt ? 'reviewed' : 'reviewRequested');
              return {
                id: row.id,
                version: currentReview ? g.version : row.version,
                kind: row.kind,
                contactId: doctor ? row.patientId : row.doctorId,
                name: doctor
                  ? valid
                    ? g.patient.user.name
                    : g.patient.code
                  : g.doctor.user.name,
                at: row.visibleAt.toISOString(),
                read: !!row.readAt,
                temporary: g.temporary,
                current:
                  currentReview ||
                  (row.version === g.version &&
                    (row.kind === 'pending'
                      ? g.status === 'pending'
                      : row.kind === 'expired'
                        ? !valid
                        : valid)),
              };
            }),
          ),
        );
        return;
      }
      const input = markRead.safeParse(req.body);
      if (req.method !== 'POST' || !req.is('application/json') || !input.success)
        return fail(400, 'Choose a notification or mark all as read.');
      const target = 'id' in input.data ? input.data.id : undefined;
      const result = await db.notification.updateMany({
        where: { ...where, ...(target ? { id: target } : { readAt: null }) },
        data: { readAt: now },
      });
      if (target && !result.count) return fail(404, 'Notification unavailable.');
      res.status(204).end();
      return;
    }
    const scope = demoKey ? { not: null } : null;
    if (req.method === 'GET' && req.path === '/') {
      const links = await db.accessGrant.findMany({
        where: {
          ...(doctor
            ? { doctorId: id, patient: { user: { demoKey: scope } } }
            : { patientId: id, doctor: { user: { demoKey: scope } } }),
          status: { in: ['approved', 'pending'] },
        },
        include: {
          patient: {
            select: {
              code: true,
              reportRevision: true,
              user: { select: { name: true, timezone: true } },
            },
          },
          doctor: { select: { user: { select: { name: true } } } },
        },
        orderBy: [{ primary: 'desc' }, { requestedAt: 'desc' }],
      });
      const now = new Date();
      const items = await Promise.all(
        links
          .filter((g) => g.status === 'pending' || active(g, now))
          .map(async (g) => {
            const pending = g.status === 'pending';
            const base = {
              id: doctor ? g.patientId : g.doctorId,
              version: g.version,
              pending,
              temporary: g.temporary,
              primary: g.primary,
              ...(g.reviewId && g.reviewRequestedAt
                ? {
                    review: {
                      id: g.reviewId,
                      requested: g.reviewRequestedAt.toISOString(),
                      completed: g.reviewedAt?.toISOString() ?? null,
                      changed:
                        g.reviewedRevision !== null &&
                        g.reviewedRevision !== g.patient.reportRevision,
                    },
                  }
                : {}),
              expires: g.expiresAt?.toISOString() ?? null,
            };
            if (!doctor) return { ...base, name: g.doctor.user.name };
            if (pending) return { ...base, name: g.patient.code };
            const today = localDay(g.patient.user.timezone);
            const week =
              g.reviewId && !g.reviewedAt
                ? await db.reading.findMany({
                    where: {
                      patientId: g.patientId,
                      date: { gte: new Date(shiftDay(today, -6)), lte: new Date(today) },
                    },
                    orderBy: [{ date: 'asc' }, { slot: 'asc' }],
                  })
                : undefined;
            const row = await db.reading.findFirst({
              where: { patientId: g.patientId },
              orderBy: [{ date: 'desc' }, { slot: 'desc' }],
            });
            return {
              ...base,
              name: g.patient.user.name,
              today,
              week: week?.map(serialize),
              revision: g.patient.reportRevision,
              latest: row ? serialize(row) : null,
            };
          }),
      );
      res.json(
        careList
          .parse(items)
          .sort((a, b) => Number(needsReview(b)) - Number(needsReview(a))),
      );
      return;
    }
    if (req.method === 'GET' && req.path.startsWith('/reports/')) {
      const patientId = readingId.safeParse(req.path.slice('/reports/'.length));
      const query = reportQuery.safeParse(req.query);
      if (!doctor || !patientId.success || !query.success)
        return fail(400, 'Invalid report request.');
      const { date, period } = query.data;
      const report = await db.$transaction(
        async (tx) => {
          const grant = await tx.accessGrant.findFirst({
            where: {
              doctorId: id,
              patientId: patientId.data,
              patient: { user: { demoKey: scope } },
            },
            include: { patient: { select: { user: { select: { timezone: true } } } } },
          });
          if (
            !grant ||
            !active(grant, new Date()) ||
            date > localDay(grant.patient.user.timezone)
          )
            return null;
          return readReport(tx, grant.patientId, date, period, cache);
        },
        { isolationLevel: 'RepeatableRead' },
      );
      if (!report) return fail(403, 'Report unavailable. Check access and date.');
      res.json(report);
      return;
    }
    if (req.method !== 'POST' || !req.is('application/json'))
      return fail(400, 'Send a JSON request.');
    if (req.path === '/reviews') {
      const input = reviewCommand.safeParse(req.body);
      if (!input.success) return fail(400, 'Check the review details.');
      const command = input.data;
      const patientId = doctor ? command.id : id;
      const doctorId = doctor ? id : command.id;
      const saved = await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Patient" WHERE id = ${patientId}::uuid FOR UPDATE`;
        const where = { patientId_doctorId: { patientId, doctorId } };
        const grant = await tx.accessGrant.findFirst({
          where: {
            patientId,
            doctorId,
            patient: { user: { demoKey: scope } },
            doctor: { user: { demoKey: scope } },
          },
          include: { patient: { select: { reportRevision: true } } },
        });
        const now = new Date();
        if (
          !grant ||
          !canReview(grant, command, !!doctor, grant.patient.reportRevision, now)
        )
          return false;
        const version = command.action === 'request' ? randomUUID() : command.reviewId;
        await tx.accessGrant.update({
          where,
          data:
            command.action === 'request'
              ? { ...clearReview, reviewId: version, reviewRequestedAt: now }
              : { reviewedAt: now, reviewedRevision: command.revision },
        });
        await tx.notification.create({
          data: {
            patientId,
            doctorId,
            version,
            kind: doctor ? 'reviewed' : 'reviewRequested',
            recipientId: command.id,
          },
        });
        return true;
      });
      if (!saved)
        return fail(
          409,
          'Access, readings or review status changed. Check the latest details and try again.',
        );
      res.status(204).end();
      return;
    }
    const request = requestAccess.safeParse(req.body);
    const change = decision.safeParse(req.body);
    const create = req.path === '/requests';
    if (create && !doctor) return fail(403, 'Doctor account required.');
    if (create ? !request.success : req.path !== '/decisions' || !change.success)
      return fail(400, 'Check the patient ID or request details.');
    const saved = await db.$transaction(async (tx) => {
      const owner =
        create && request.success
          ? await tx.patient.findFirst({
              where: { code: request.data.patientCode, user: { demoKey: scope } },
            })
          : null;
      const patientId = create ? owner?.id : doctor ? change.data?.id : id;
      const doctorId = doctor ? id : change.data?.id;
      if (!patientId || !doctorId) return false;
      // Serialize decisions for a patient, including changes between two primary doctors.
      await tx.$queryRaw`SELECT id FROM "Patient" WHERE id = ${patientId}::uuid FOR UPDATE`;
      const where = { patientId_doctorId: { patientId, doctorId } };
      const grant = await tx.accessGrant.findUnique({ where });
      const now = new Date();
      if (create && request.success) {
        if (grant && (active(grant, now) || grant.status === 'pending')) return false;
        const data = {
          ...clearReview,
          temporary: request.data.temporary,
          status: 'pending' as const,
          requestedAt: now,
          approvedAt: null,
          expiresAt: null,
          revokedAt: null,
          primary: false,
          version: randomUUID(),
        };
        const created = await tx.accessGrant.upsert({
          where,
          create: { patientId, doctorId, ...data },
          update: data,
        });
        await notifyCare(tx, created, 'pending');
        return true;
      }
      if (!change.success || !grant || grant.version !== change.data.version)
        return false;
      const data = transition(grant, change.data.action, !!doctor, now);
      if (!data) return false;
      if (change.data.action === 'primary') {
        const old = await tx.accessGrant.findFirst({
          where: { patientId, primary: true },
        });
        if (old?.doctorId === doctorId) return false;
        if (old) {
          const removed = await tx.accessGrant.update({
            where: { patientId_doctorId: { patientId, doctorId: old.doctorId } },
            data: { ...clearReview, primary: false, version: randomUUID() },
          });
          await notifyCare(tx, removed, 'replaced');
        }
      }
      const updated = await tx.accessGrant.update({
        where,
        data: { ...clearReview, ...data, version: randomUUID() },
      });
      await notifyCare(
        tx,
        updated,
        change.data.action === 'primary' ? 'primary' : updated.status,
      );
      return true;
    });
    if (!saved)
      return fail(
        409,
        create
          ? 'Check the ID and existing requests or access.'
          : 'Access has changed. Refresh and try again.',
      );
    res.status(204).end();
  });
  return router;
}

import { notifyCare } from './inbox.js';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import type { Prisma, PrismaClient } from '@sweety/database';
import { localDay, localMinute, samples } from '@sweety/shared';

export async function changeSamples(
  tx: Prisma.TransactionClient,
  patientId: string,
  action: 'load' | 'clear',
  variant = 0,
) {
  const patient = await tx.patient.update({
    where: { id: patientId, user: { demoKey: { not: null } } },
    data: { reportRevision: { increment: 1 } },
    select: { user: { select: { timezone: true } } },
  });
  if (action === 'clear')
    return tx.reading.deleteMany({ where: { patientId, fixture: true } });
  const now = new Date();
  const today = localDay(patient.user.timezone, now);
  const minute = localMinute(patient.user.timezone, now);
  return tx.reading.createMany({
    skipDuplicates: true,
    data: samples(today, variant).map((row) => ({
      ...row,
      patientId,
      fixture: true,
      date: new Date(row.date),
      time:
        row.date === today && row.time > minute
          ? null
          : new Date('1970-01-01T' + row.time + ':00Z'),
    })),
  });
}

export async function seedDemo(db: PrismaClient) {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Use a separate local review database.');
  return db.$transaction((tx) => populate(tx), { timeout: 60000 });
}

export function hostedDemos() {
  return process.env.NODE_ENV === 'production' && process.env.HOSTED_DEMOS === '1';
}

export function demosAvailable() {
  return process.env.NODE_ENV !== 'production' || hostedDemos();
}

const restored = new WeakMap<PrismaClient, string>();

export async function restoreDemos(db: PrismaClient) {
  if (!hostedDemos()) return;
  const date = localDay('Asia/Kolkata', new Date());
  if (restored.get(db) === date) return;
  const day = new Date(date);
  // The unique date makes concurrent starts safe. A failed refresh rolls back the marker.
  await db.$transaction(
    async (tx) => {
      const claim = await tx.demoRefresh.createMany({
        data: [{ day }],
        skipDuplicates: true,
      });
      if (!claim.count) return;
      await populate(tx, true);
    },
    { timeout: 60000 },
  );
  restored.set(db, date);
}

async function populate(tx: Prisma.TransactionClient, restore = false) {
  const passwordHash = await bcrypt.hash(randomUUID(), 12);
  async function create(demoKey: string, name: string, doctor = false) {
    const code = randomUUID().replaceAll('-', '').toUpperCase();
    const user = await tx.user.upsert({
      where: { demoKey },
      update: {},
      create: {
        demoKey,
        name,
        email: randomUUID() + '@example.invalid',
        passwordHash,
        timezone: 'Asia/Kolkata',
        ...(doctor
          ? { doctor: { create: {} } }
          : {
              patient: {
                create: { code: 'SW-' + code.slice(0, 6) + '-' + code.slice(6, 12) },
              },
            }),
      },
      select: { id: true },
    });
    return user.id;
  }
  const patient = await create('patient', 'Asha Kumar');
  const second = await create('temporary', 'Ravi Das');
  const pending = await create('pending', 'Mira Rao');
  const doctor = await create('doctor', 'Dr Ananya Sen', true);
  const other = await create('consultant', 'Dr Dev Shah', true);
  if (restore) {
    const patients = [patient, second, pending];
    const doctors = [doctor, other];
    const members = [...patients, ...doctors];
    await tx.patient.updateMany({
      where: { id: { in: patients } },
      data: { reminderEnabled: false, reminderTime: '20:00' },
    });
    await tx.reading.deleteMany({ where: { patientId: { in: patients } } });
    await tx.notification.deleteMany({ where: { recipientId: { in: members } } });
    await tx.accessGrant.deleteMany({
      where: { patientId: { in: patients }, doctorId: { in: doctors } },
    });
    await tx.session.deleteMany({
      where: { userId: { in: members }, expiresAt: { lte: new Date() } },
    });
  }
  const approvedAt = new Date();
  for (const [patientId, doctorId, kind] of [
    [patient, doctor, 'primary'],
    [second, doctor, 'temporary'],
    [pending, doctor, 'pending'],
    [patient, other, 'pending'],
  ] as const) {
    const temporary = kind === 'temporary';
    const data = {
      temporary,
      reviewId: null,
      reviewRequestedAt: null,
      reviewedAt: null,
      reviewedRevision: null,
      primary: kind === 'primary',
      status: kind === 'pending' ? ('pending' as const) : ('approved' as const),
      approvedAt: kind === 'pending' ? null : approvedAt,
      expiresAt: temporary ? new Date(approvedAt.getTime() + 86400000) : null,
    };
    const grant = await tx.accessGrant.upsert({
      where: { patientId_doctorId: { patientId, doctorId } },
      create: { patientId, doctorId, ...data },
      update: { ...data, revokedAt: null, version: randomUUID() },
    });
    await tx.notification.deleteMany({ where: { patientId, doctorId } });
    await notifyCare(tx, grant, grant.status);
  }
  let count = 0;
  for (const [i, id] of [patient, second, pending].entries())
    count += (await changeSamples(tx, id, 'load', i)).count;
  return count;
}

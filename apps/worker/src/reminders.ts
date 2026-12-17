import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@sweety/database';
import { dueDate, reminderJobSchema, reminderProfile } from '@sweety/shared';

const select = {
  id: true,
  reminderEnabled: true,
  reminderTime: true,
  user: { select: { timezone: true } },
} as const;
function profile({
  reminderEnabled,
  reminderTime,
  user,
}: {
  reminderEnabled: boolean;
  reminderTime: string;
  user: { timezone: string };
}) {
  return reminderProfile.parse({
    reminderEnabled,
    reminderTime,
    timezone: user.timezone,
  });
}
export async function scan(
  db: PrismaClient,
  enqueue: (patientId: string, date: string) => Promise<void>,
  now = new Date(),
) {
  const patients = await db.patient.findMany({
    where: { reminderEnabled: true },
    select,
  });
  for (const patient of patients) {
    const date = dueDate(profile(patient), now, 0);
    if (!date) continue;
    const patientId = patient.id;
    const day = new Date(date);
    const sent = await db.notification.findUnique({
      where: { patientId_reminderDate: { patientId, reminderDate: day } },
      select: { id: true },
    });
    if (sent) continue;
    const count = await db.reading.count({ where: { patientId, date: day } });
    if (dueDate(profile(patient), now, count)) await enqueue(patientId, date);
  }
}
export async function deliver(
  db: PrismaClient,
  payload: unknown,
  clock = () => new Date(),
) {
  const { patientId, date } = reminderJobSchema.parse(payload);
  return db.$transaction(async (tx) => {
    // Journal writes and settings changes serialize on the same patient row.
    await tx.$queryRaw`SELECT id FROM "Patient" WHERE id = ${patientId}::uuid FOR UPDATE`;
    const patient = await tx.patient.findUnique({ where: { id: patientId }, select });
    if (!patient) return false;
    const day = new Date(date);
    const count = await tx.reading.count({ where: { patientId, date: day } });
    if (dueDate(profile(patient), clock(), count) !== date) return false;
    const result = await tx.notification.createMany({
      data: [
        {
          recipientId: patientId,
          patientId,
          version: randomUUID(),
          kind: 'reminder',
          reminderDate: day,
        },
      ],
      skipDuplicates: true,
    });
    return result.count === 1;
  });
}

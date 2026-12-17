import { it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@sweety/database';
import { slots } from '@sweety/shared';
import { deliver, scan } from '../src/reminders.js';

it.skipIf(process.env.SWEETY_DB_TEST !== '1')(
  'rechecks queued work and deduplicates concurrent deliveries',
  async () => {
    const db = new PrismaClient();
    try {
      const { id } = await db.user.create({
        data: {
          email: randomUUID() + '@example.invalid',
          name: 'Reminder test',
          passwordHash: randomUUID(),
          timezone: 'UTC',
          patient: { create: { code: randomUUID(), reminderEnabled: true } },
        },
      });
      const now = () => new Date('2026-12-17T20:00:00Z');
      const payload = { patientId: id, date: '2026-12-17' };
      const queued: string[] = [];
      await scan(
        db,
        async (patientId, date) => {
          if (id === patientId) queued.push(date);
        },
        now(),
      );
      expect(queued).toEqual([payload.date]);
      await db.patient.update({ where: { id }, data: { reminderEnabled: false } });
      expect(await deliver(db, payload, now)).toBe(false);
      await db.patient.update({ where: { id }, data: { reminderEnabled: true } });
      expect(await deliver(db, { ...payload, date: '2026-12-16' }, now)).toBe(false);
      await db.reading.createMany({
        data: slots.map((slot) => ({
          patientId: id,
          date: new Date(payload.date),
          slot,
          value: 120,
        })),
      });
      expect(await deliver(db, payload, now)).toBe(false);
      await db.reading.deleteMany({ where: { patientId: id, slot: 'dinner' } });
      const results = await Promise.all([
        deliver(db, payload, now),
        deliver(db, payload, now),
      ]);
      expect(results.filter(Boolean)).toHaveLength(1);
      expect(
        await db.notification.count({ where: { recipientId: id, kind: 'reminder' } }),
      ).toBe(1);
    } finally {
      await db.$disconnect();
    }
  },
);

import { connectReportCache } from '../src/report-cache.js';
import { care } from '../src/care.js';
import { inbox, careList, viewer, type Contact } from '@sweety/shared';
import { expect, it, vi } from 'vitest';
import { once } from 'node:events';
import express from 'express';
import { PrismaClient } from '@sweety/database';
import { demoRoster, listResult } from '@sweety/shared';
import { seedDemo, restoreDemos } from '../src/demo.js';
import { auth } from '../src/auth.js';
import { journal } from '../src/journal.js';
it.skipIf(process.env.SWEETY_DB_TEST !== '1')(
  'limits demo controls to the seeded patient and preserves edits',
  async () => {
    const db = new PrismaClient();
    const cache =
      process.env.SWEETY_REDIS_TEST === '1' ? connectReportCache() : undefined;
    const server = express()
      .use(express.json())
      .use('/auth', auth(db))
      .use('/care', care(db, cache))
      .use(journal(db, cache))
      .listen(0, '127.0.0.1');
    try {
      await once(server, 'listening');
      const address = server.address();
      if (!address || typeof address === 'string') throw Error('Missing port');
      const call = (
        path: string,
        cookie = '',
        body?: object,
        method = body ? 'POST' : 'GET',
      ) =>
        fetch('http://127.0.0.1:' + address.port + path, {
          method,
          headers: { cookie, 'content-type': 'application/json' },
          body: body ? JSON.stringify(body) : null,
        });
      const login = async (role: string) =>
        (await call('/auth/demo', '', { role })).headers
          .get('set-cookie')
          ?.split(';')[0] ?? '';
      expect((await call('/auth/demo', '', { role: 'patient' })).status).toBe(503);
      expect(await seedDemo(db)).toBeGreaterThan(900);
      expect(await seedDemo(db)).toBe(0);
      const patient = await login('patient');
      const doctor = await login('doctor');
      const notices = async (cookie: string) =>
        inbox.parse(await (await call('/care/notifications', cookie)).json());
      const mark = async (cookie: string, body: object) =>
        (await call('/care/notifications', cookie, body)).status;
      const requestNotice = (await notices(patient))[0]!;
      expect(requestNotice.kind).toBe('pending');
      expect(await mark(doctor, { id: requestNotice.id })).toBe(404);
      expect(await mark(patient, { id: requestNotice.id })).toBe(204);
      expect((await notices(patient))[0]?.read).toBe(true);
      expect((await notices(doctor)).every((n) => !n.read)).toBe(true);
      expect((await notices(doctor)).some((n) => n.kind === 'expired')).toBe(false);
      expect(await mark(doctor, { all: true })).toBe(204);
      expect((await notices(doctor)).every((n) => n.read)).toBe(true);
      const settings = { reminderEnabled: true, reminderTime: '19:30' };
      expect((await call('/care/reminder', doctor, settings)).status).toBe(403);
      expect(
        (await call('/care/reminder', patient, { ...settings, patientId: 'other' }))
          .status,
      ).toBe(400);
      expect((await call('/care/reminder', patient, settings)).status).toBe(204);
      expect(await (await call('/care/reminder', patient)).json()).toMatchObject(
        settings,
      );
      const roster = async () =>
        demoRoster.parse(await (await call('/auth/demo/patients', doctor)).json());
      expect(await roster()).toHaveLength(2);
      expect((await call('/auth/demo/patients', patient)).status).toBe(403);
      expect(
        (await call('/auth/demo/readings', doctor, { action: 'clear' })).status,
      ).toBe(403);
      const list = async () =>
        listResult.parse(await (await call('/readings', patient)).json());
      const before = await list();
      expect(
        (await call('/readings/' + before.items[0]?.id, patient, { value: 123 }, 'PATCH'))
          .status,
      ).toBe(200);
      expect(
        (await call('/auth/demo/readings', patient, { action: 'clear' })).status,
      ).toBe(200);
      expect((await list()).total).toBe(1);
      expect((await roster())[1]?.count).toBeGreaterThan(300);
      await call('/auth/demo/readings', patient, { action: 'load' });
      expect((await list()).total).toBe(before.total);
      expect((await list()).items[0]?.value).toBe(123);
      const contacts = async (cookie: string) =>
        careList.parse(await (await call('/care', cookie)).json());
      const first = (await contacts(doctor)).find((c) => c.primary)!;
      const report = '/care/reports/' + first.id + '?period=daily&date=' + first.today;
      expect(await (await call(report, doctor)).json()).toMatchObject({
        readings: expect.arrayContaining([
          expect.objectContaining({ id: before.items[0]?.id, edited: true }),
        ]),
      });
      const perform = async (cookie: string, c: Contact, action: string) =>
        (await call('/care/decisions', cookie, { id: c.id, version: c.version, action }))
          .status;
      const team = await contacts(patient);
      const primary = team.find((c) => c.primary)!;
      const review = async (cookie: string, body: object) =>
        (await call('/care/reviews', cookie, body)).status;
      const ask = {
        action: 'request',
        id: primary.id,
        version: primary.version,
        previous: null,
      };
      expect(await review(patient, ask)).toBe(204);
      expect(await review(patient, ask)).toBe(409);
      const queued = (await contacts(doctor))[0]!;
      expect(queued.id).toBe(first.id);
      expect(queued.week?.length).toBeGreaterThan(0);
      const finish = {
        action: 'complete',
        id: queued.id,
        version: queued.version,
        reviewId: queued.review!.id,
        revision: queued.revision,
      };
      expect(await review(doctor, { ...finish, revision: queued.revision! + 1 })).toBe(
        409,
      );
      expect(await review(doctor, finish)).toBe(204);
      expect(await review(doctor, finish)).toBe(409);
      expect(
        (await notices(patient)).filter((n) => n.kind === 'reviewed' && n.current),
      ).toHaveLength(1);
      expect(await review(patient, ask)).toBe(409);
      expect(await review(patient, { ...ask, previous: finish.reviewId })).toBe(204);
      const outstanding = (await contacts(doctor))[0]!.review!;
      const other = team.find((c) => c.pending)!;
      expect(await perform(patient, other, 'approve')).toBe(204);
      expect(
        await perform(
          patient,
          (await contacts(patient)).find((c) => c.id === other.id)!,
          'primary',
        ),
      ).toBe(204);
      expect(await review(doctor, { ...finish, reviewId: outstanding.id })).toBe(409);
      expect(await perform(patient, primary, 'revoke')).toBe(409);
      const updated = (await contacts(patient)).find((c) => c.id === primary.id)!;
      expect(updated.primary).toBe(false);
      expect(await perform(patient, updated, 'revoke')).toBe(204);
      expect((await call(report, doctor)).status).toBe(403);
      const profile = viewer.parse(await (await call('/auth/me', patient)).json());
      const request = async () =>
        (
          await call('/care/requests', doctor, {
            patientCode: profile.patient?.code,
            temporary: true,
          })
        ).status;
      expect(await request()).toBe(204);
      expect(await request()).toBe(409);
      expect((await call(report, doctor)).status).toBe(403);
      const incoming = async () => (await contacts(patient)).find((c) => c.pending)!;
      const stale = await incoming();
      expect(
        await perform(
          doctor,
          (await contacts(doctor)).find((c) => c.id === first.id)!,
          'cancel',
        ),
      ).toBe(204);
      expect(await request()).toBe(204);
      expect(await perform(patient, stale, 'approve')).toBe(409);
      expect(await perform(patient, await incoming(), 'approve')).toBe(204);
      expect((await call(report, doctor)).status).toBe(200);
      expect((await call('/readings', doctor)).status).toBe(403);
      expect(await notices(patient)).toContainEqual(
        expect.objectContaining({ id: requestNotice.id, current: false }),
      );
      expect((await notices(patient)).some((n) => n.kind === 'cancelled')).toBe(true);
      expect((await notices(doctor)).some((n) => n.kind === 'revoked')).toBe(true);
      expect((await notices(doctor)).some((n) => n.kind === 'approved' && !n.read)).toBe(
        true,
      );
      const temp = (await contacts(patient)).find((c) => c.temporary)!;
      const expiry = () =>
        db.notification.count({
          where: { version: temp.version, kind: 'expired', readAt: null },
        });
      expect(await expiry()).toBe(2);
      await mark(patient, { all: true });
      expect(await expiry()).toBe(2);
      expect(await perform(patient, temp, 'revoke')).toBe(204);
      expect(await expiry()).toBe(0);
    } finally {
      server.close();
      cache?.disconnect();
      await db.$disconnect();
    }
  },
);

it.skipIf(process.env.SWEETY_DB_TEST !== '1')(
  'restores shared samples once per day without touching registered accounts',
  async () => {
    const db = new PrismaClient();
    const replica = new PrismaClient();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('HOSTED_DEMOS', '1');
    try {
      const regular = await db.user.create({
        data: {
          name: 'Isolation test',
          email: 'isolation-' + crypto.randomUUID() + '@example.invalid',
          timezone: 'UTC',
          passwordHash: 'unused',
          patient: {
            create: {
              code: crypto.randomUUID(),
              readings: {
                create: { date: new Date('2025-01-01'), slot: 'fasting', value: 97 },
              },
            },
          },
        },
      });
      const before = await db.reading.findMany({ where: { patientId: regular.id } });
      await Promise.all([restoreDemos(db), restoreDemos(replica)]);
      const { id } = await db.user.findUniqueOrThrow({ where: { demoKey: 'patient' } });
      const where = { patientId: id };
      const readings = await db.reading.count({ where });
      expect(readings).toBeGreaterThan(300);
      expect(
        await db.accessGrant.count({
          where: { ...where, primary: true, status: 'approved' },
        }),
      ).toBe(1);
      expect(await db.demoRefresh.count()).toBe(1);
      await db.reading.deleteMany({ where });
      const restart = new PrismaClient();
      try {
        await restoreDemos(restart);
      } finally {
        await restart.$disconnect();
      }
      expect(await db.reading.count({ where })).toBe(0);
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(Date.now() + 86400000);
      await restoreDemos(db);
      expect(await db.reading.count({ where })).toBeGreaterThan(300);
      expect(await db.reading.findMany({ where: { patientId: regular.id } })).toEqual(
        before,
      );
    } finally {
      vi.useRealTimers();
      vi.unstubAllEnvs();
      await db.$disconnect();
      await replica.$disconnect();
    }
  },
  15000,
);

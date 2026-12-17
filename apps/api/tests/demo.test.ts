import { care } from '../src/care.js';
import { careList, viewer, type Contact } from '@sweety/shared';
import { expect, it } from 'vitest';
import { once } from 'node:events';
import express from 'express';
import { PrismaClient } from '@sweety/database';
import { demoRoster, listResult } from '@sweety/shared';
import { seedDemo } from '../src/demo.js';
import { auth } from '../src/auth.js';
import { journal } from '../src/journal.js';
it.skipIf(process.env.SWEETY_DB_TEST !== '1')(
  'limits demo controls to the seeded patient and preserves edits',
  async () => {
    const db = new PrismaClient();
    const server = express()
      .use(express.json())
      .use('/auth', auth(db))
      .use('/care', care(db))
      .use(journal(db))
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
      expect((await call(report, doctor)).status).toBe(200);
      const perform = async (cookie: string, c: Contact, action: string) =>
        (await call('/care/decisions', cookie, { id: c.id, version: c.version, action }))
          .status;
      const team = await contacts(patient);
      const primary = team.find((c) => c.primary)!;
      const other = team.find((c) => c.pending)!;
      expect(await perform(patient, other, 'approve')).toBe(204);
      expect(
        await perform(
          patient,
          (await contacts(patient)).find((c) => c.id === other.id)!,
          'primary',
        ),
      ).toBe(204);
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
    } finally {
      server.close();
      await db.$disconnect();
    }
  },
);

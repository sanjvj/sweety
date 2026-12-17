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
    } finally {
      server.close();
      await db.$disconnect();
    }
  },
);

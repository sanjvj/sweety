import express from 'express';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { PrismaClient } from '@sweety/database';
import { viewer } from '@sweety/shared';
import { it, expect } from 'vitest';
import { auth } from '../src/auth.js';
it.skipIf(process.env.SWEETY_DB_TEST !== '1')(
  'registers only patients, persists login and revokes on logout',
  async () => {
    const db = new PrismaClient();
    const tokens: string[] = [];
    const server = express()
      .use(
        express.json(),
        auth(db, async (_email, token) => {
          tokens.push(token);
        }),
      )
      .listen(0, '127.0.0.1');
    try {
      await once(server, 'listening');
      const address = server.address();
      if (!address || typeof address === 'string') throw new Error('Missing port');
      const call = (path: string, body?: object, cookie = '') =>
        fetch('http://127.0.0.1:' + address.port + '/' + path, {
          method: body ? 'POST' : 'GET',
          headers: { 'content-type': 'application/json', cookie },
          body: body ? JSON.stringify(body) : null,
        });
      const account = {
        email: randomUUID() + '@example.invalid',
        password: randomUUID(),
      };
      const input = {
        ...account,
        confirmPassword: account.password,
        name: 'Test',
        timezone: 'Asia/Kolkata',
      };
      expect((await call('register', { ...input, role: 'doctor' })).status).toBe(400);
      const created = await call('register', input);
      const patient = viewer.parse(await created.json());
      expect(patient.patient?.code).toMatch(/^SW-/);
      expect(patient.doctor).toBeNull();
      expect(
        (
          await call(
            'demo/readings',
            { action: 'clear' },
            created.headers.get('set-cookie')?.split(';')[0],
          )
        ).status,
      ).toBe(403);
      expect((await call('register', input)).status).toBe(409);
      expect((await call('login', { ...account, password: 'incorrect' })).status).toBe(
        401,
      );
      const login = await call('login', account);
      const cookie = login.headers.get('set-cookie')?.split(';')[0];
      expect(cookie).toBeTruthy();
      expect(await (await call('me', undefined, cookie)).json()).toEqual(patient);
      expect((await call('logout', {}, cookie)).status).toBe(200);
      expect(await (await call('me', undefined, cookie)).json()).toBeNull();
      const ask = (email: string) => call('forgot', { email });
      expect(await (await ask('missing@example.invalid')).json()).toBeNull();
      expect(tokens).toHaveLength(0);
      expect(await (await ask(account.email)).json()).toBeNull();
      await ask(account.email);
      expect(tokens).toHaveLength(1);
      const password = randomUUID();
      const reset = () =>
        call('reset', { token: tokens.at(-1), password, confirmPassword: password });
      const where = { email: account.email };
      expect((await db.user.findUniqueOrThrow({ where })).resetDigest).not.toBe(
        tokens[0],
      );
      await db.user.update({ where, data: { resetExpires: new Date(0) } });
      expect((await reset()).status).toBe(400);
      await ask(account.email);
      expect(tokens).toHaveLength(2);
      expect((await Promise.all([reset(), reset()])).map((r) => r.status).sort()).toEqual(
        [200, 400],
      );
      expect(
        await (
          await call('me', undefined, created.headers.get('set-cookie')?.split(';')[0])
        ).json(),
      ).toBeNull();
      expect((await call('login', account)).status).toBe(401);
      expect((await call('login', { ...account, password })).status).toBe(200);
    } finally {
      server.close();
      await db.$disconnect();
    }
  },
  15000,
);

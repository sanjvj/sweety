import { connectReportCache } from '../src/report-cache.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import { createServer } from 'node:http';
import { PrismaClient } from '@sweety/database';
import { entrySchema, listResult, reportResult } from '@sweety/shared';
import { auth } from '../src/auth.js';
import { journal } from '../src/journal.js';

describe.skipIf(process.env.SWEETY_DB_TEST !== '1')('patient journal', () => {
  const db = new PrismaClient();
  const cache = process.env.SWEETY_REDIS_TEST === '1' ? connectReportCache() : undefined;
  const server = createServer(
    express().use(express.json()).use('/auth', auth(db)).use(journal(db, cache)),
  );
  let url: string;
  let primary: string;
  let other: string;
  const email = randomUUID() + '@example.invalid';
  async function register(address: string) {
    const password = randomUUID();
    const r = await fetch(url + '/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Test',
        timezone: 'Asia/Kolkata',
        email: address,
        password,
        confirmPassword: password,
      }),
    });
    const cookie = r.headers.get('set-cookie')?.split(';')[0];
    if (!cookie) throw new Error('Expected successful registration');
    return cookie;
  }
  beforeAll(async () => {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('No port');
    url = 'http://127.0.0.1:' + addr.port;
    primary = await register(email);
    other = await register(randomUUID() + '@example.invalid');
  });
  afterAll(async () => {
    server.close();
    cache?.disconnect();
    await db.$disconnect();
  });
  function api(path: string, method = 'GET', body?: object, cookie = primary) {
    return fetch(url + path, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : null,
    });
  }
  const data = {
    date: '2024-02-29',
    slot: 'lunch',
    value: 126,
    time: '14:15',
    note: 'Walk',
  };
  const post = (input: object) => api('/readings', 'POST', input);
  it('requires a patient session and rejects invalid input', async () => {
    expect((await api('/readings', 'GET', undefined, '')).status).toBe(401);
    for (const change of [
      { date: '2999-01-01' },
      { value: 39 },
      { value: 600.5 },
      { value: '' },
      { patientId: randomUUID() },
    ])
      expect((await post({ ...data, ...change })).status).toBe(400);
    const reversed = await api('/readings?from=2026-10-15&to=2026-10-01');
    expect(reversed.status).toBe(400);
    expect(await reversed.json()).toEqual({
      message: 'Start date must precede the end date.',
    });
    expect((await api('/readings?limit=0')).status).toBe(400);
  });
  it('round trips optional fields, enforces ownership and moves a reading', async () => {
    const row = entrySchema.parse(await (await post(data)).json());
    expect(row).toMatchObject({ ...data, edited: false });
    const path = '/readings/' + row.id;
    for (const method of ['GET', 'PATCH', 'DELETE'])
      expect(
        (await api(path, method, method === 'PATCH' ? { value: 150 } : undefined, other))
          .status,
      ).toBe(404);
    expect(
      await (
        await api('/reports?date=2024-03-01&period=previous', 'GET', undefined, other)
      ).json(),
    ).toMatchObject({ count: 0, average: null });
    const changed = await api(path, 'PATCH', {
      date: '2024-03-01',
      note: null,
      time: null,
    });
    expect(await changed.json()).toMatchObject({
      time: null,
      note: null,
      date: '2024-03-01',
      value: 126,
    });
    expect((await api(path, 'DELETE')).status).toBe(204);
    expect((await api(path)).status).toBe(404);
  });
  it('allows one concurrent insert and preserves full-day edits and revision integrity', async () => {
    const input = { ...data, date: '2024-06-02' };
    const before = await db.patient.findFirstOrThrow({ where: { user: { email } } });
    const pair = await Promise.all([post(input), post(input)]);
    expect(pair.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await pair.find((r) => r.status === 409)?.json()).toMatchObject({
      message: expect.stringContaining('After lunch'),
    });
    const row = entrySchema.parse(await pair.find((r) => r.status === 201)?.json());
    for (const slot of ['fasting', 'breakfast', 'dinner'])
      expect((await post({ ...input, slot })).status).toBe(201);
    expect(await (await post(input)).json()).toEqual({
      message: 'You can add only 4 readings per day.',
    });
    const path = '/readings/' + row.id;
    expect((await api(path, 'PATCH', { slot: 'dinner' })).status).toBe(409);
    expect(await (await api(path, 'PATCH', { value: input.value })).json()).toMatchObject(
      { edited: false },
    );
    expect(await (await api(path, 'PATCH', { value: 600 })).json()).toMatchObject({
      edited: true,
    });
    const after = await db.patient.findUniqueOrThrow({ where: { id: before.id } });
    expect(after.reportRevision - before.reportRevision).toBe(5);
    const page = listResult.parse(
      await (await api('/readings?from=2024-06-02&to=2024-06-02&page=2&limit=2')).json(),
    );
    expect(page.total).toBe(4);
    expect(await (await api('/readings/summary?date=2024-06-02')).json()).toMatchObject({
      streak: 1,
      date: '2024-06-02',
    });
    expect(page.items.map((i) => i.slot)).toEqual(['lunch', 'dinner']);
  });
  it('reports a full previous month, month to date and daily with distinct cutoffs', async () => {
    for (const [date, value] of [
      ['2024-09-30', 40],
      ['2024-10-01', 100],
      ['2024-10-15', 101],
      ['2024-10-16', 600],
    ])
      await post({ ...data, date, value });
    const report = async (period: string) =>
      reportResult.parse(
        await (await api('/reports?date=2024-10-15&period=' + period)).json(),
      );
    expect(await report('previous')).toMatchObject({ count: 1, average: 40 });
    expect(await report('mtd')).toMatchObject({
      count: 2,
      average: 100.5,
      highest: 101,
      lowest: 100,
    });
    expect(await report('daily')).toMatchObject({
      count: 1,
      readings: [{ slot: 'lunch', value: 101 }],
    });
  });
  it('invalidates empty, daily and monthly results on writes, note edits, moves and deletion', async () => {
    const date = '2023-01-31';
    const get = async (anchor = date, period = 'daily', cookie = primary) =>
      reportResult.parse(
        await (
          await api(
            '/reports?date=' + anchor + '&period=' + period,
            'GET',
            undefined,
            cookie,
          )
        ).json(),
      );
    expect((await get()).count).toBe(0);
    const row = entrySchema.parse(await (await post({ ...data, date })).json());
    const path = '/readings/' + row.id;
    expect((await get()).count).toBe(1);
    expect((await get(date, 'daily', other)).count).toBe(0);
    expect((await get('2023-02-02', 'previous')).count).toBe(1);
    await api(path, 'PATCH', { note: 'Updated' });
    expect((await get()).readings[0]?.note).toBe('Updated');
    await api(path, 'PATCH', { date: '2023-02-01' });
    expect((await get('2023-02-02', 'previous')).count).toBe(0);
    expect((await get('2023-02-02', 'mtd')).count).toBe(1);
    await api(path, 'DELETE');
    expect((await get('2023-02-02', 'mtd')).count).toBe(0);
  });
  it('enforces the patient clock on new and merged readings', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-17T11:43:30Z'));
      const today = '2026-12-17';
      const input = { ...data, date: today, time: '17:14' };
      expect(await (await post(input)).json()).toMatchObject({
        message: 'Time cannot be in the future.',
      });
      const row = entrySchema.parse(
        await (await post({ ...input, time: '17:13' })).json(),
      );
      const path = '/readings/' + row.id;
      expect((await api(path, 'PATCH', { time: '17:14' })).status).toBe(400);
      expect(
        (await api(path, 'PATCH', { date: '2026-12-16', time: '23:59' })).status,
      ).toBe(200);
      expect((await api(path, 'PATCH', { date: today })).status).toBe(400);
      await api(path, 'DELETE');
    } finally {
      vi.useRealTimers();
    }
  });
});

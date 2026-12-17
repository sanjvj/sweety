import { once } from 'node:events';
import express from 'express';
import { it, expect, vi } from 'vitest';
import { failureContext, protectRequests, throttle } from '../src/security.js';
import { sessionFilter } from '../src/auth.js';

it('checks browser writes, ignores spoofed forwarding and keeps auth budgets separate', async () => {
  vi.stubEnv('APP_ORIGIN', 'https://sweety.example');
  const server = express()
    .use(protectRequests)
    .post('/login', throttle(2), (_req, res) => {
      res.sendStatus(204);
    })
    .post('/forgot', throttle(1), (_req, res) => {
      res.sendStatus(204);
    })
    .listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No test port');
    const call = (headers: Record<string, string>, path = '/login') =>
      fetch('http://127.0.0.1:' + address.port + path, { method: 'POST', headers });
    expect((await call({ origin: 'https://other.example' })).status).toBe(403);
    expect((await call({ 'sec-fetch-site': 'same-site' })).status).toBe(403);
    const ok = await call({
      origin: 'https://sweety.example',
      'sec-fetch-site': 'same-origin',
    });
    expect(ok.status).toBe(204);
    expect(ok.headers.get('cache-control')).toBe('no-store');
    expect((await call({})).status).toBe(204);
    const blocked = await call({ 'x-forwarded-for': '192.0.2.5' });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
    expect((await call({}, '/forgot')).status).toBe(204);
  } finally {
    server.close();
    vi.unstubAllEnvs();
  }
});

it('excludes demo users from production session queries', () => {
  vi.stubEnv('NODE_ENV', 'production');
  try {
    const req = Object.create(express.request) as express.Request;
    req.headers = {};
    expect(sessionFilter(req)).toMatchObject({ user: { demoKey: null } });
  } finally {
    vi.unstubAllEnvs();
  }
});

it('limits failure diagnostics to the API area and application frame', () => {
  const error = new TypeError('private field');
  error.stack =
    'TypeError: private field\n    at handler (/app/apps/api/dist/care.js:23:7)';
  expect(failureContext('GET', '/care/reports/private-id?date=secret', error)).toEqual({
    event: 'request_failed',
    method: 'GET',
    area: 'care',
    category: 'TypeError',
    source: 'care.js:23:7',
  });
  expect(failureContext('POST', '/unknown/private-id', 'secret')).toMatchObject({
    area: 'other',
    category: 'UnexpectedError',
  });
});

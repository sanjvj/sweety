import { it, expect, vi } from 'vitest';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { type Report } from '@sweety/shared';
import { cachedReport, connectReportCache, reportKey } from '../src/report-cache.js';
const scope = {
  patientId: randomUUID(),
  revision: 1,
  demo: false,
  timezone: 'UTC',
  today: '2026-10-15',
  date: '2026-10-14',
  period: 'daily' as const,
};
const empty: Report = {
  insights: {
    today: scope.today,
    recorded: 0,
    possible: 0,
    percent: null,
    previousAverage: null,
    change: null,
  },
  start: scope.date,
  end: scope.date,
  period: 'daily',
  count: 0,
  readings: [],
  average: null,
  highest: null,
  lowest: null,
};
it('separates patient, revision, day, timezone, anchor, period and demo scope', () => {
  const key = reportKey(scope);
  for (const override of [
    { patientId: randomUUID() },
    { revision: 2 },
    { today: '2026-10-16' },
    { timezone: 'Asia/Kolkata' },
    { date: '2026-10-13' },
    { period: 'previous' as const },
    { demo: true },
  ])
    expect(reportKey({ ...scope, ...override })).not.toBe(key);
  expect(key).not.toContain(scope.patientId);
});
it('keeps database results available when Redis fails or holds invalid data', async () => {
  const get = vi
    .fn()
    .mockRejectedValueOnce(Error('offline'))
    .mockResolvedValueOnce('{')
    .mockResolvedValueOnce('{}')
    .mockResolvedValue(null);
  const setex = vi.fn().mockRejectedValue(Error('offline'));
  const load = vi.fn(async () => empty);
  for (let i = 0; i < 4; i++)
    expect(await cachedReport({ get, setex }, scope, load)).toEqual(empty);
  expect(load).toHaveBeenCalledTimes(4);
  expect(setex).toHaveBeenCalledTimes(3);
});
it.skipIf(process.env.SWEETY_REDIS_TEST !== '1')(
  'reuses a real Redis entry until the patient revision changes',
  async () => {
    const client = connectReportCache();
    const updated = { ...scope, revision: 2 };
    try {
      await once(client, 'ready');
      const load = vi.fn(async () => empty);
      await cachedReport(client, scope, load);
      expect(await cachedReport(client, scope, load)).toEqual(empty);
      expect(load).toHaveBeenCalledTimes(1);
      const ttl = await client.ttl(reportKey(scope));
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(300);
      await cachedReport(client, updated, load);
      expect(load).toHaveBeenCalledTimes(2);
    } finally {
      if (client.status === 'ready')
        await client.del(reportKey(scope), reportKey(updated));
      client.disconnect();
    }
  },
);

import { it, expect } from 'vitest';
import {
  periodRange,
  dayView,
  statistics,
  localDay,
  occupiedMessage,
  slots,
  firstFree,
  latest,
  dailyTrend,
  slotTrend,
  patchSchema,
  listQuery,
  type Entry,
} from '../src/index.js';
const a: Entry = {
  date: '2026-10-15',
  id: '123',
  value: 100,
  slot: 'fasting',
  time: '08:00',
  note: null,
};
const b: Entry = { ...a, slot: 'lunch', value: 105, time: '13:00' };
it('resolves the same instant on different local dates', () => {
  const at = new Date('2026-12-31T20:00Z');
  expect(localDay('Asia/Kolkata', at)).toBe('2027-01-01');
  expect(localDay('America/New_York', at)).toBe('2026-12-31');
});
it('distinguishes duplicates and full days', () => {
  expect(occupiedMessage(['fasting'], 'lunch')).toBeNull();
  expect(occupiedMessage(['lunch'], 'lunch')).toMatch(/an After lunch/);
  expect(occupiedMessage(slots, 'lunch')).toMatch(/only 4/);
  expect(firstFree([a, b])).toBe('breakfast');
  expect(firstFree(slots.map((slot) => ({ ...a, slot })))).toBeUndefined();
});
it('uses recorded times only if complete', () => {
  expect(latest([])).toBeUndefined();
  expect(latest([a, b])).toEqual(b);
  expect(latest([{ ...a, time: '14:00' }, b])?.slot).toBe('fasting');
  expect(latest([{ ...b, time: null }, a])?.slot).toBe('lunch');
});
it('bounds list queries and accepts nullable patch fields', () => {
  expect(listQuery.parse({})).toEqual({ page: 1, limit: 20 });
  for (const q of [
    { page: '0' },
    { limit: '101' },
    { owner: 'x' },
    { from: '2026-10-05', to: '2026-10-01' },
  ])
    expect(listQuery.safeParse(q).success).toBe(false);
  expect(patchSchema.parse({ time: null, note: null })).toEqual({
    time: null,
    note: null,
  });
  expect(patchSchema.safeParse({}).success).toBe(false);
});
it.each([
  ['2026-10-15', 'daily', '2026-10-15', '2026-10-15'],
  ['2026-10-15', 'mtd', '2026-10-01', '2026-10-15'],
  ['2026-10-15', 'previous', '2026-09-01', '2026-09-30'],
  ['2026-01-01', 'previous', '2025-12-01', '2025-12-31'],
  ['2024-03-31', 'previous', '2024-02-01', '2024-02-29'],
] as const)('bounds %s %s', (date, period, start, end) =>
  expect(periodRange(date, period)).toEqual({ start, end }),
);
it('averages readings once and leaves gaps', () => {
  expect(statistics([])).toEqual({
    count: 0,
    average: null,
    highest: null,
    lowest: null,
  });
  expect(statistics([a, a, b])).toEqual({
    count: 3,
    average: 101.7,
    highest: 105,
    lowest: 100,
  });
  const days = dailyTrend(a.date, '2026-10-17', [b, a]);
  expect(slotTrend(days).map((point) => point.value)).toEqual([
    100,
    null,
    105,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  expect(slotTrend(days, 'lunch').map((point) => point.value)).toEqual([105, null, null]);
  expect(slotTrend(days)[4]?.connect).toBe(false);
  expect(slotTrend(days)[1]?.connect).toBe(true);
});

import { streakThrough, historyGroups } from '../src/journal.js';
it('keeps yesterday’s streak until today is complete and stops at gaps', () => {
  const days = new Set(['2026-10-11', '2026-10-13', '2026-10-14']);
  expect(streakThrough(a.date, days)).toBe(2);
  days.add(a.date);
  expect(streakThrough(a.date, days)).toBe(3);
  days.delete('2026-10-14');
  expect(streakThrough(a.date, days)).toBe(1);
  expect(streakThrough(a.date, new Set())).toBe(0);
});
it('keeps each measurement in the trend and groups history', () => {
  const week = [a, b, { ...b, date: '2026-10-14' }];
  const view = dayView({ week, today: a.date, date: a.date, streak: 0 });
  expect(view.latest).toEqual(b);
  expect(view.trend.at(-1)?.items).toEqual([a, b]);
  expect(historyGroups(week).map(([date]) => date)).toEqual([a.date, '2026-10-14']);
});
it('compares only the nearest earlier reading in the same slot', () => {
  const compare = (week: Entry[]) =>
    dayView({ today: a.date, date: a.date, week, streak: 0 }).comparison;
  expect(compare([a, { ...b, date: '2026-10-14' }])).toBeNull();
  expect(
    compare([a, { ...a, date: '2026-10-13', value: 110 }, { ...a, date: '2026-10-10' }]),
  ).toEqual({ date: '2026-10-13', delta: -10 });
});

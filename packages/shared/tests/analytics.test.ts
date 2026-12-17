import { expect, it } from 'vitest';
import { comparisonRange, reportInsights, slots } from '../src/journal.js';
it('clamps elapsed comparisons and handles year boundaries', () => {
  expect(comparisonRange('2024-03-31', 'mtd').end).toBe('2024-02-29');
  expect(comparisonRange('2025-03-15', 'mtd').end).toBe('2025-02-15');
  expect(comparisonRange('2026-01-01', 'daily').end).toBe('2025-12-31');
  expect(comparisonRange('2026-01-01', 'previous')).toEqual({
    start: '2025-11-01',
    end: '2025-11-30',
  });
});
it('counts backfilled days and gaps, excluding today from consistency only', () => {
  const range = { start: '2026-01-01', end: '2026-01-05' };
  const rows = slots.map((slot, i) => ({
    id: String(i),
    slot,
    date: i === 3 ? range.end : '2026-01-03',
    value: 110,
    time: null,
    note: null,
  }));
  expect(
    reportInsights(rows, [{ value: 100 }], range.end, rows[0]?.date, range.end, range),
  ).toMatchObject({ possible: 8, recorded: 3, percent: 38, change: 10 });
  expect(reportInsights([], [], range.end, undefined, range.end, range)).toMatchObject({
    possible: 0,
    percent: null,
    change: null,
  });
});

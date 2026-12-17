import { expect, it } from 'vitest';
import { samples, readingSchema } from '../src/index.js';
it('generates reproducible readings across leap day with gaps and a free slot today', () => {
  const today = '2024-03-01';
  const rows = samples(today);
  expect(rows).toEqual(samples(today));
  expect(rows.filter((r) => r.date === today)).toHaveLength(3);
  expect(rows.some((r) => r.date === '2024-02-29')).toBe(true);
  expect(new Set(rows.map((r) => r.date)).size).toBeLessThan(90);
  expect(new Set(rows.map((r) => r.date + r.slot)).size).toBe(rows.length);
  const schema = readingSchema(today);
  for (const row of rows)
    expect(schema.safeParse({ ...row, note: row.note ?? undefined }).success).toBe(true);
});

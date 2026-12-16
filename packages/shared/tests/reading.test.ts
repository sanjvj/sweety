import { describe, expect, it } from 'vitest';
import { readingSchema } from '../src/index.js';
const schema = readingSchema('2026-12-16');
const valid = { date: '2026-12-16', slot: 'fasting', value: 100 };
describe('reading validation', () => {
  it.each([40, 600, ' 98 '])('accepts %s', (value) =>
    expect(schema.parse({ ...valid, value }).value).toBe(Number(value)),
  );
  it.each([undefined, null, '', '  '])('reports missing %s', (value) =>
    expect(() => schema.parse({ ...valid, value })).toThrow(
      'Please enter a glucose value.',
    ),
  );
  it.each([39, 601, 40.5, '1e2', '0x40', true, NaN])('rejects %s', (value) =>
    expect(schema.safeParse({ ...valid, value }).success).toBe(false),
  );
  it.each([
    { date: '2026-12-17' },
    { date: '2025-02-29' },
    { slot: 'unknown' },
    { time: '25:00' },
    { note: 'a'.repeat(251) },
    { ownerId: 'other' },
  ])('rejects %j', (fields) =>
    expect(schema.safeParse({ ...valid, ...fields }).success).toBe(false),
  );
  it('allows historical leap days', () =>
    expect(
      schema.parse({ ...valid, date: '2024-02-29', time: '08:30', note: ' Walk ' }).note,
    ).toBe('Walk'));
});

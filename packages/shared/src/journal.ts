import { z } from 'zod';
import { readingSchema, slotSchema, type Slot } from './reading.js';
import { slotLabels } from './labels.js';
export const day = z.iso
  .date({ error: 'Choose a valid calendar date.' })
  .refine((s) => !s.startsWith('0000'), 'Choose a valid calendar date.');
export const readingId = z.uuid();
const fields = readingSchema('9999-12-31');
export const patchSchema = fields
  .partial()
  .extend({
    time: fields.shape.time.nullable(),
    note: fields.shape.note.nullable(),
  })
  .refine((obj) => Object.keys(obj).length > 0, 'Choose a field to edit.');
export const entrySchema = z.strictObject({
  id: readingId,
  edited: z.boolean().optional(),
  date: day,
  slot: slotSchema,
  value: z.int().min(40).max(600),
  time: z.iso.time({ precision: -1 }).nullable(),
  note: z.string().max(250).nullable(),
});
export type Entry = z.infer<typeof entrySchema>;
export const slots = slotSchema.options;
export const localDay = (timezone: string, now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
export function shiftDay(date: string, offset: number) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
export function occupiedMessage(taken: Slot[], slot: Slot) {
  if (taken.length === slots.length) return 'You can add only 4 readings per day.';
  if (!taken.includes(slot)) return null;
  return (
    'You already have ' +
    (slot === 'fasting' ? 'a ' : 'an ') +
    slotLabels[slot] +
    ' reading for this date.'
  );
}
export function firstFree(rows: Entry[]) {
  return slots.find((slot) => !rows.some((row) => row.slot === slot));
}
export function latest(rows: Entry[]) {
  const timed = rows.every((r) => r.time);
  return [...rows].sort(
    (a, b) =>
      (timed ? (b.time ?? '').localeCompare(a.time ?? '') : 0) ||
      slots.indexOf(b.slot) - slots.indexOf(a.slot),
  )[0];
}
const positive = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.int().positive());
export const listQuery = z
  .strictObject({
    page: positive.pipe(z.number().max(1000000)).default(1),
    limit: positive.pipe(z.number().max(100)).default(20),
    slot: slotSchema.optional(),
    from: day.optional(),
    to: day.optional(),
  })
  .refine(
    (q) => !q.from || !q.to || q.from <= q.to,
    'Start date must precede the end date.',
  );
export const listResult = z.strictObject({
  items: z.array(entrySchema),
  page: z.int(),
  limit: z.int(),
  total: z.int(),
  today: day,
});
export const periods = {
  daily: 'Daily',
  mtd: 'Month to date',
  previous: 'Previous month',
} as const;
export type Period = keyof typeof periods;
export const reportQuery = z.strictObject({
  date: day,
  period: z.enum(['daily', 'mtd', 'previous']),
});
export function periodRange(date: string, period: Period) {
  const start = date.slice(0, 8) + '01';
  if (period === 'daily') return { start: date, end: date };
  if (period === 'mtd') return { start, end: date };
  const end = shiftDay(start, -1);
  return { start: end.slice(0, 8) + '01', end };
}
export function statistics(rows: ReadonlyArray<{ value: number }>) {
  const values = rows.map((r) => r.value);
  const count = values.length;
  return {
    count,
    highest: count ? Math.max(...values) : null,
    lowest: count ? Math.min(...values) : null,
    average: count
      ? Math.round((values.reduce((a, b) => a + b, 0) * 10) / count) / 10
      : null,
  };
}
export function dailyTrend(start: string, end: string, rows: Entry[]) {
  const points = [];
  for (let date = start; date <= end; date = shiftDay(date, 1)) {
    const items = rows.filter((r) => r.date === date);
    points.push({ date, items });
    if (date === end) break;
  }
  return points;
}
// Preserve empty positions so a missing meal never moves a later reading.
export function slotTrend(
  days: ReturnType<typeof dailyTrend>,
  series: Slot | 'all' = 'all',
) {
  const selected = series === 'all' ? slots : [series];
  return days.flatMap((day) =>
    selected.map((slot, index) => {
      const entry = day.items.find((row) => row.slot === slot);
      return {
        date: day.date,
        slot,
        value: entry?.value ?? null,
        edited: entry?.edited ?? false,
        connect: index > 0 || series !== 'all',
      };
    }),
  );
}
export const reportResult = z.strictObject({
  insights: z.strictObject({
    today: day,
    recorded: z.int().nonnegative(),
    possible: z.int().nonnegative(),
    percent: z.number().min(0).max(100).nullable(),
    previousAverage: z.number().nullable(),
    change: z.number().nullable(),
  }),
  start: day,
  end: day,
  period: reportQuery.shape.period,
  readings: z.array(entrySchema),
  count: z.int(),
  average: z.number().nullable(),
  highest: z.int().nullable(),
  lowest: z.int().nullable(),
});
export type Report = z.infer<typeof reportResult>;

export const summaryQuery = z.strictObject({ date: day.optional() });
export const summaryResult = z.strictObject({
  timezone: z.string(),
  date: day,
  today: day,
  week: z.array(entrySchema),
  streak: z.int().nonnegative(),
});
export function streakThrough(date: string, completeDates: Set<string>) {
  let current = completeDates.has(date) ? date : shiftDay(date, -1);
  let count = 0;
  while (completeDates.has(current)) {
    count++;
    current = shiftDay(current, -1);
  }
  return count;
}
export function dayView(summary: Omit<z.infer<typeof summaryResult>, 'timezone'>) {
  const rows = summary.week.filter((r) => r.date === summary.date);
  const current = latest(rows);
  const previous = summary.week
    .filter((r) => r.slot === current?.slot && r.date < summary.date)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  return {
    rows,
    comparison:
      current && previous
        ? { date: previous.date, delta: current.value - previous.value }
        : null,
    latest: current,
    free: firstFree(rows),
    trend: dailyTrend(shiftDay(summary.date, -6), summary.date, summary.week),
  };
}
export function historyGroups(rows: Entry[]) {
  const groups = new Map<string, Entry[]>();
  for (const row of rows) {
    const group = groups.get(row.date) ?? [];
    group.push(row);
    groups.set(row.date, group);
  }
  return Array.from(groups);
}

// Calendar display uses Monday as the first column and UTC calendar arithmetic.
export function calendarMonth(anchor: string, offset = 0) {
  const date = new Date(anchor.slice(0, 7) + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + offset);
  const first = date.toISOString().slice(0, 10);
  const leading = (date.getUTCDay() + 6) % 7;
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return {
    first,
    leading,
    days: Array.from({ length: date.getUTCDate() }, (_, i) => shiftDay(first, i)),
  };
}

export function comparisonRange(date: string, period: Period) {
  const { start } = periodRange(date, period);
  const end = shiftDay(start, -1);
  if (period === 'daily') return { start: end, end };
  const month = end.slice(0, 8);
  const matching = month + date.slice(-2);
  return {
    start: month + '01',
    end: period === 'mtd' && matching < end ? matching : end,
  };
}
export function reportInsights(
  rows: Entry[],
  prior: Pick<Entry, 'value'>[],
  registered: string,
  first: string | undefined,
  today: string,
  range: { start: string; end: string },
) {
  const tracking = first && first < registered ? first : registered;
  const days = calendarMonth(range.start).days.filter(
    (d) => d >= range.start && d <= range.end && d >= tracking && d < today,
  );
  const recorded = rows.filter((r) => days.includes(r.date)).length;
  const possible = days.length * slots.length;
  const mean = (items: Pick<Entry, 'value'>[]) =>
    items.reduce((sum, r) => sum + r.value, 0) / items.length;
  return {
    today,
    recorded,
    possible,
    percent: possible ? Math.round((100 * recorded) / possible) : null,
    previousAverage: statistics(prior).average,
    change:
      rows.length && prior.length
        ? Math.round(1000 * (mean(rows) / mean(prior) - 1)) / 10
        : null,
  };
}
export function reportView(report: Report) {
  const month = calendarMonth(report.start);
  const counts = new Map(
    dailyTrend(report.start, report.end, report.readings).map((d) => [
      d.date,
      d.items.length,
    ]),
  );
  return {
    leading: month.leading,
    days: month.days.map((date) => ({
      date,
      count: counts.get(date),
      future: date > report.insights.today,
    })),
    todayCount: counts.get(report.insights.today),
    means: slots.map((slot) => ({
      slot,
      ...statistics(report.readings.filter((r) => r.slot === slot)),
    })),
  };
}

import { it, expect } from 'vitest';
import { dueDate, reminderSettings } from '../src/index.js';
const prefs = { reminderEnabled: true, reminderTime: '20:00', timezone: 'Asia/Kolkata' };
it('uses local time, catches up and rolls over at midnight', () => {
  const due = (t: string) => dueDate(prefs, new Date('2026-12-17T' + t + 'Z'), 3);
  expect(due('14:29:59')).toBeNull();
  expect(due('14:30:00')).toBe('2026-12-17');
  expect(due('18:29:59')).toBe('2026-12-17');
  expect(due('18:30:00')).toBeNull();
});
it('skips full days and disabled schedules and rejects invalid times', () => {
  const now = new Date('2026-12-17T16:00:00Z');
  expect(dueDate(prefs, now, 4)).toBeNull();
  expect(dueDate({ ...prefs, reminderEnabled: false }, now, 0)).toBeNull();
  expect(
    reminderSettings.safeParse({ reminderEnabled: true, reminderTime: '24:00' }).success,
  ).toBe(false);
});

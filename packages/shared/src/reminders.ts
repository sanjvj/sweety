import { z } from 'zod';
import { localDay, slots } from './journal.js';
export const reminderSettings = z.strictObject({
  reminderEnabled: z.boolean(),
  reminderTime: z.iso.time({ precision: -1 }),
});
export const reminderProfile = reminderSettings.extend({ timezone: z.string() });
export type ReminderProfile = z.infer<typeof reminderProfile>;
export function dueDate(profile: ReminderProfile, now: Date, recorded: number) {
  if (!profile.reminderEnabled || recorded >= slots.length) return null;
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: profile.timezone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);
  return clock >= profile.reminderTime ? localDay(profile.timezone, now) : null;
}

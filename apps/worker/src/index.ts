import { reminderJobSchema } from '@sweety/shared';
export function parseReminderJob(payload: unknown) {
  return reminderJobSchema.parse(payload);
}

import { z } from 'zod';
import { shiftDay, slots, day } from './journal.js';
export const demoLogin = z.strictObject({ role: z.enum(['patient', 'doctor']) });
export const demoAction = z.strictObject({ action: z.enum(['load', 'clear']) });
export const demoResult = z.strictObject({ count: z.int().nonnegative() });
export const demoRoster = z.array(
  z.strictObject({
    name: z.string(),
    primary: z.boolean(),
    temporary: z.boolean(),
    count: z.int().nonnegative(),
  }),
);
export function samples(today: string, variant = 0) {
  day.parse(today);
  return Array.from({ length: 90 }, (_, i) => i).flatMap((i) => {
    const date = shiftDay(today, -i);
    if (i % 19 === 9) return [];
    return slots.slice(0, i === 0 ? 3 : i % 7 === 5 ? 2 : 4).map((slot, j) => ({
      date,
      slot,
      value: [96, 139, 129, 135].at(j)! + ((i * 13 + j * 7 + variant * 5) % 25) - 12,
      time: ['07:15', '09:30', '14:00', '20:45'].at(j)!,
      note: j === 0 && i % 6 === 0 ? 'Morning walk before breakfast' : null,
    }));
  });
}
export const demoEnabled = z.boolean();

// Schema API https://zod.dev/api
import { z } from 'zod';

export const slotSchema = z.enum(['fasting', 'breakfast', 'lunch', 'dinner']);
export type Slot = z.infer<typeof slotSchema>;
const required = 'Please enter a glucose value.';
const range = 'Value must be a whole number between 40 and 600 mg/dL.';
export const glucoseSchema = z.preprocess(
  (raw) => {
    if (raw === null || (typeof raw === 'string' && !raw.trim())) return undefined;
    if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) return Number(raw);
    return raw;
  },
  z
    .number({ error: (issue) => (issue.input === undefined ? required : range) })
    .int(range)
    .min(40, range)
    .max(600, range),
);

// Supply the patient's local calendar date at the boundary.
export function readingSchema(today: string) {
  const cutoff = z.iso.date().parse(today);
  return z.strictObject({
    date: z.iso
      .date({ error: 'Choose a valid calendar date.' })
      .refine((s) => !s.startsWith('0000'), 'Choose a valid calendar date.')
      .refine((date) => date <= cutoff, 'Date cannot be in the future.'),
    slot: slotSchema,
    value: glucoseSchema,
    time: z.iso.time({ precision: -1 }).optional(),
    note: z.string().trim().max(250).optional(),
  });
}
export type Reading = z.infer<ReturnType<typeof readingSchema>>;
export const healthSchema = z.strictObject({ status: z.literal('ok') });
export const portSchema = z.coerce.number().int().min(1).max(65535).default(3000);
export const reminderJobSchema = z.strictObject({
  patientId: z.uuid(),
  date: z.iso.date(),
});

export const releaseSchema = z.strictObject({
  commit: z.string().regex(/^[a-f0-9]{40}$/),
});

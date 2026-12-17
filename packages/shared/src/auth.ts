import { z } from 'zod';
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
// https://github.com/kelektiv/node.bcrypt.js#security-issues-and-concerns
const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .refine(
    (v) => new TextEncoder().encode(v).length <= 72,
    'Use a password of at most 72 bytes.',
  );
export const loginInput = z.strictObject({ email, password });
export const registerInput = loginInput
  .extend({
    name: z.string().trim().min(1, 'Enter your name.').max(100),
    timezone: z.string().refine((value) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, 'Invalid timezone.'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords must match.',
  });
export const viewer = z.strictObject({
  demoKey: z.string().nullable(),
  name: z.string(),
  patient: z.strictObject({ code: z.string() }).nullable(),
  doctor: z.strictObject({ id: z.uuid() }).nullable(),
});
export type Viewer = z.infer<typeof viewer>;
export const authError = z.object({ message: z.string() });

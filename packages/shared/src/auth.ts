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

export const forgotInput = z.strictObject({ email });
export const resetInput = z
  .strictObject({
    token: z.string().regex(/^[0-9a-f]{64}$/, 'Invalid reset link. Request a new one.'),
    password,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords must match.',
    path: ['confirmPassword'],
  });
export const mailConfig = z.object({
  APP_ORIGIN: z
    .url({ protocol: /^https$/ })
    .refine((value) => new URL(value).origin === value),
  RESEND_API_KEY: z.string().trim().min(1),
  RESET_FROM: z.email(),
});

// https://resend.com/docs/api-reference/emails/send-email
export const resendReceipt = z.object({ id: z.string().trim().min(1) });

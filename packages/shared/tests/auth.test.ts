import { expect, it } from 'vitest';
import { registerInput, resetInput, mailConfig } from '../src/auth.js';
const data = {
  name: ' Sanjay ',
  email: 'S@Example.com',
  password: 'abcde123',
  confirmPassword: 'abcde123',
  timezone: 'Asia/Kolkata',
};
it('normalizes account fields', () =>
  expect(registerInput.parse(data)).toMatchObject({
    name: 'Sanjay',
    email: 's@example.com',
  }));
it.each([
  { password: 'short', confirmPassword: 'short' },
  { confirmPassword: 'wrong' },
  { timezone: 'invalid' },
  { password: '🙂'.repeat(19), confirmPassword: '🙂'.repeat(19) },
])('rejects invalid registration %#', (fields) =>
  expect(registerInput.safeParse({ ...data, ...fields }).success).toBe(false),
);
it('checks the reset secret, password confirmation and bcrypt byte bound', () => {
  const form = {
    token: 'f'.repeat(64),
    password: data.password,
    confirmPassword: data.password,
  };
  expect(resetInput.safeParse(form).success).toBe(true);
  for (const change of [
    { token: 'f'.repeat(63) },
    { confirmPassword: 'other' },
    { password: 'é'.repeat(37), confirmPassword: 'é'.repeat(37) },
    { email: data.email },
  ]) {
    expect(resetInput.safeParse({ ...form, ...change }).success).toBe(false);
  }
});
it('requires an HTTPS origin without a path or credentials for email links', () => {
  const valid = {
    APP_ORIGIN: 'https://example.org',
    RESEND_API_KEY: 'test',
    RESET_FROM: 'hello@example.org',
  };
  expect(mailConfig.safeParse(valid).success).toBe(true);
  for (const APP_ORIGIN of [
    'http://example.org',
    'https://example.org/path',
    'https://user@example.org',
  ]) {
    expect(mailConfig.safeParse({ ...valid, APP_ORIGIN }).success).toBe(false);
  }
});

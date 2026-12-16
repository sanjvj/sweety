import { expect, it } from 'vitest';
import { registerInput } from '../src/auth.js';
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

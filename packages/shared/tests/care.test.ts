import { expect, it } from 'vitest';
import { active, transition, pageNumbers } from '../src/care.js';
const now = new Date('2026-12-17T23:59:59Z');
const pending = { status: 'pending', temporary: true, expiresAt: null };
it('starts temporary access at approval and excludes the expiry instant', () => {
  const end = new Date(now.getTime() + 86400000);
  expect(transition(pending, 'approve', false, now)).toEqual({
    status: 'approved',
    approvedAt: now,
    expiresAt: end,
  });
  const approved = { ...pending, status: 'approved', expiresAt: end };
  expect(active(approved, new Date(+end - 1))).toBe(true);
  expect(active(approved, end)).toBe(false);
  expect(transition(approved, 'primary', false, now)).toBeNull();
  expect(transition(approved, 'revoke', false, end)).toBeNull();
});
it('restricts decisions to the expected role and state', () => {
  expect(transition(pending, 'cancel', true, now)).toEqual({ status: 'cancelled' });
  expect(transition(pending, 'cancel', false, now)).toBeNull();
  expect(transition(pending, 'approve', true, now)).toBeNull();
  expect(transition(pending, 'decline', false, now)).toEqual({ status: 'declined' });
  expect(transition({ ...pending, status: 'revoked' }, 'approve', false, now)).toBeNull();
});
it('keeps ten numbered pages in range near either end', () => {
  expect(pageNumbers(1, 16)).toContain(10);
  expect(pageNumbers(10, 16)).toContain(10);
  expect(pageNumbers(16, 16)).toEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  expect(pageNumbers(1, 1)).toEqual([1]);
});

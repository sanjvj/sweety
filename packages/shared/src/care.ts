import { z } from 'zod';
import { day, entrySchema } from './journal.js';
export const requestAccess = z.strictObject({
  patientCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^SW-[A-F0-9]{6}-[A-F0-9]{6}$/),
  temporary: z.boolean(),
});
export const decision = z.strictObject({
  id: z.uuid(),
  version: z.uuid(),
  action: z.enum(['approve', 'decline', 'cancel', 'primary', 'revoke']),
});
export type Action = z.infer<typeof decision>['action'];
export const careList = z.array(
  z.strictObject({
    id: z.uuid(),
    version: z.uuid(),
    name: z.string(),
    pending: z.boolean(),
    temporary: z.boolean(),
    primary: z.boolean(),
    review: z
      .object({
        id: z.uuid(),
        requested: z.iso.datetime(),
        completed: z.iso.datetime().nullable(),
        changed: z.boolean(),
      })
      .optional(),
    revision: z.int().optional(),
    week: z.array(entrySchema).optional(),
    expires: z.iso.datetime().nullable(),
    today: day.optional(),
    latest: entrySchema.nullable().optional(),
  }),
);
export type Contact = z.infer<typeof careList>[number];
type Grant = { status: string; temporary: boolean; expiresAt: Date | null };
export function active(g: Grant, now: Date) {
  return (
    g.status === 'approved' && (!g.temporary || (!!g.expiresAt && g.expiresAt > now))
  );
}
export function transition(g: Grant, action: Action, doctor: boolean, now: Date) {
  if (doctor)
    return action === 'cancel' && g.status === 'pending'
      ? { status: 'cancelled' as const }
      : null;
  if (g.status === 'pending') {
    if (action === 'approve')
      return {
        status: 'approved' as const,
        approvedAt: now,
        expiresAt: g.temporary ? new Date(now.getTime() + 86400000) : null,
      };
    if (action === 'decline') return { status: 'declined' as const };
  }
  if (active(g, now)) {
    if (action === 'revoke')
      return { status: 'revoked' as const, revokedAt: now, primary: false };
    if (action === 'primary' && !g.temporary) return { primary: true };
  }
  return null;
}
export function pageNumbers(page: number, total: number, width = 10) {
  const start = Math.max(1, Math.min(page - Math.floor(width / 2), total - width + 1));
  return Array.from({ length: Math.min(width, total) }, (_, i) => start + i);
}

const reviewPair = { id: z.uuid(), version: z.uuid() };
export const reviewCommand = z.discriminatedUnion('action', [
  z.strictObject({
    ...reviewPair,
    action: z.literal('request'),
    previous: z.uuid().nullable(),
  }),
  z.strictObject({
    ...reviewPair,
    action: z.literal('complete'),
    reviewId: z.uuid(),
    revision: z.int().nonnegative(),
  }),
]);
export const clearReview = {
  reviewId: null,
  reviewRequestedAt: null,
  reviewedAt: null,
  reviewedRevision: null,
};
export function canReview(
  g: Grant & {
    primary: boolean;
    version: string;
    reviewId: string | null;
    reviewedAt: Date | null;
  },
  command: z.infer<typeof reviewCommand>,
  doctor: boolean,
  revision: number,
  now: Date,
) {
  if (!active(g, now) || g.temporary || !g.primary || command.version !== g.version)
    return false;
  if (command.action === 'request')
    return !doctor && command.previous === g.reviewId && (!g.reviewId || !!g.reviewedAt);
  return (
    doctor &&
    !g.reviewedAt &&
    command.reviewId === g.reviewId &&
    command.revision === revision
  );
}
export function needsReview(contact: Contact) {
  return !!contact.review && !contact.review.completed;
}

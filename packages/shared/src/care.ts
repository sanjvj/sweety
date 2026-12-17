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

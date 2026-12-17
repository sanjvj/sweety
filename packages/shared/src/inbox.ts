import { z } from 'zod';
export const notificationTitles = {
  reviewRequested: 'Review requested',
  reviewed: 'Your doctor marked your request reviewed',
  pending: 'Access requested',
  approved: 'Access approved',
  declined: 'Request declined',
  cancelled: 'Request cancelled',
  revoked: 'Access revoked',
  expired: 'Temporary access expired',
  primary: 'Primary doctor assigned',
  replaced: 'Primary doctor changed',
};
export const notificationKind = z.enum(notificationTitlesKeys());
function notificationTitlesKeys() {
  return Object.keys(notificationTitles) as (keyof typeof notificationTitles)[];
}
export const inbox = z.array(
  z.union([
    z.strictObject({
      kind: z.literal('reminder'),
      id: z.uuid(),
      date: z.iso.date(),
      read: z.boolean(),
      at: z.iso.datetime(),
    }),
    z.strictObject({
      id: z.uuid(),
      version: z.uuid(),
      contactId: z.uuid(),
      name: z.string(),
      kind: notificationKind,
      at: z.iso.datetime(),
      read: z.boolean(),
      temporary: z.boolean(),
      current: z.boolean(),
    }),
  ]),
);
export type Notice = z.infer<typeof inbox>[number];
export type CareNotice = Exclude<Notice, { kind: 'reminder' }>;
export const markRead = z.union([
  z.strictObject({ id: z.uuid() }),
  z.strictObject({ all: z.literal(true) }),
]);
export function groupNotices(rows: Notice[], timezone: string) {
  const dates = new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'long',
    timeZone: timezone,
  });
  const groups = new Map<string, Notice[]>();
  for (const item of rows) {
    const label = dates.format(new Date(item.at));
    const group = groups.get(label) ?? [];
    group.push(item);
    groups.set(label, group);
  }
  return Array.from(groups);
}

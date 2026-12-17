import { expect, it } from 'vitest';
import { groupNotices, markRead, type Notice } from '../src/inbox.js';
it('groups newest first across local midnight without changing timestamps', () => {
  const item: Notice = {
    id: 'one',
    version: 'v',
    contactId: 'contact',
    at: '2026-12-16T18:30:00Z',
    kind: 'approved',
    name: 'Test',
    read: false,
    temporary: true,
    current: true,
  };
  const rows = [item, { ...item, at: '2026-12-16T18:29:59Z' }];
  expect(groupNotices(rows, 'Asia/Kolkata').map(([day]) => day)).toEqual([
    '17 December 2026',
    '16 December 2026',
  ]);
  expect(groupNotices(rows, 'UTC')).toHaveLength(1);
  expect(groupNotices([], 'UTC')).toEqual([]);
});
it('requires an explicit mark-all or a single notification identifier', () => {
  expect(markRead.safeParse({ all: true }).success).toBe(true);
  for (const value of [
    {},
    { all: false },
    { id: 'bad' },
    { all: true, recipientId: 'other' },
  ])
    expect(markRead.safeParse(value).success).toBe(false);
});

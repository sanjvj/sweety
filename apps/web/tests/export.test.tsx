import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Report } from '@sweety/shared';
import { Export } from '../src/journal/Export.js';

const date = '2026-10-15';
const report: Report = {
  period: 'daily',
  start: date,
  end: date,
  count: 1,
  average: 105,
  highest: 105,
  lowest: 105,
  insights: {
    today: date,
    recorded: 1,
    possible: 4,
    percent: 25,
    previousAverage: null,
    change: null,
  },
  readings: [
    { id: 'one', slot: 'fasting', date, time: null, value: 105, note: 'private note' },
  ],
};
it('prints daily values with the patient name and omits notes by default', () => {
  const html = renderToStaticMarkup(<Export name="Asha & Co" report={report} />);
  expect(html).toContain('Asha &amp; Co');
  expect(html).toContain('Glucose by time slot');
  expect(html).toContain('<td>105</td>');
  expect(html).not.toContain('private note');
});
it('keeps four positions per day for a month even when some days are missing', () => {
  const html = renderToStaticMarkup(
    <Export name="Asha" report={{ ...report, period: 'mtd', start: '2026-10-01' }} />,
  );
  expect(html).toContain('Four slots per day');
  expect(html).toContain('1 Oct 2026 – 15 Oct 2026');
  expect(html).not.toContain('Glucose by time slot');
});

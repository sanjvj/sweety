// @vitest-environment jsdom
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Analytics } from '../src/journal/Analytics.js';
afterEach(cleanup);
it('pairs the November report and October baseline with their own averages in December', () => {
  render(
    <Analytics
      anchor="2026-12-17"
      choose={() => {}}
      report={{
        start: '2026-11-01',
        end: '2026-11-30',
        period: 'previous',
        average: 132,
        highest: 132,
        lowest: 132,
        count: 1,
        readings: [
          {
            id: '1',
            slot: 'fasting',
            value: 132,
            date: '2026-11-02',
            note: null,
            time: null,
          },
        ],
        insights: {
          today: '2026-12-17',
          recorded: 1,
          possible: 120,
          percent: 1,
          previousAverage: 120,
          change: 10,
        },
      }}
    />,
  );
  const rows = screen.getAllByRole('term').map((term) => term.parentElement?.textContent);
  expect(rows).toEqual([
    'Report period1 Nov 2026 – 30 Nov 2026132.0 mg/dL',
    'Compared with1 Oct 2026 – 31 Oct 2026120.0 mg/dL',
  ]);
  expect(screen.getByText('+10.0%')).toBeTruthy();
});

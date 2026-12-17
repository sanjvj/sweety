// @vitest-environment jsdom
import React from 'react';
import { render, fireEvent, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { dailyTrend, type Entry } from '@sweety/shared';
import { Trend } from '../src/journal/Trend.js';
afterEach(cleanup);
const date = '2026-12-17';
const row: Entry = {
  id: 'one',
  date,
  slot: 'fasting',
  time: null,
  note: null,
  value: 97,
};
it('shows actual readings for the chosen day without bridging lunch or midnight', () => {
  const points = dailyTrend('2026-12-11', date, [
    { ...row, date: '2026-12-16', slot: 'dinner', value: 125 },
    row,
    { ...row, slot: 'breakfast', value: 147 },
    { ...row, slot: 'dinner', value: 132 },
  ]);
  render(<Trend startOnDay points={points} />);
  const graph = screen.getByRole('img');
  expect(graph.querySelectorAll('circle')).toHaveLength(3);
  expect(graph.querySelectorAll('line')).toHaveLength(1);
  expect(
    Array.from(graph.querySelectorAll('.slot-value'), (el) => el.textContent),
  ).toEqual(['97', '147', '132']);
  fireEvent.click(graph.querySelectorAll('.hit')[1]!);
  expect(screen.getByText(/After breakfast · 147 mg/, { selector: 'p' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: '7 days' }));
  expect(graph.querySelectorAll('circle')).toHaveLength(4);
  expect(graph.querySelectorAll('line')).toHaveLength(1);
  expect(graph.querySelectorAll('.day-divider')).toHaveLength(6);
});

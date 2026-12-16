import { it, expect } from 'vitest';
import { calendarMonth } from '../src/journal.js';
it('lays out leap February without overflowing a 31-day anchor', () => {
  const month = calendarMonth('2024-03-31', -1);
  expect(month.leading).toBe(3);
  expect(month.days).toHaveLength(29);
  expect(month.days.at(-1)).toBe('2024-02-29');
  expect(calendarMonth('2025-02-28').days).toHaveLength(28);
});
it('aligns Mondays and Sundays across years', () => {
  expect(calendarMonth('2023-12-31', 1).leading).toBe(0);
  expect(calendarMonth('2024-01-01', -1).first).toBe('2023-12-01');
  expect(calendarMonth('2024-09-12').leading).toBe(6);
});

// @vitest-environment jsdom
import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, it, expect, vi } from 'vitest';
import { Journey } from '../src/Journey.js';

vi.mock('../src/Appearance.js', () => ({ Appearance: () => null }));
const code = 'SW-123456-ABCDEF';
function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, 'clipboard');
});
it('supports back and skip without revealing the ID early', () => {
  const finish = vi.fn();
  render(<Journey code={code} finish={finish} />);
  click('Continue');
  expect(screen.getByRole('heading').textContent).toBe('See your patterns.');
  expect(screen.queryByText(code)).toBeNull();
  click('Back');
  expect(screen.getByLabelText('Step 1 of 3')).toBeTruthy();
  click('Skip');
  expect(finish).toHaveBeenCalledTimes(1);
});
it('allows manual copying when blocked, retries and finishes', async () => {
  const finish = vi.fn();
  const writeText = vi
    .fn()
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  render(<Journey code={code} finish={finish} />);
  click('Continue');
  click('Continue');
  expect(screen.getByText(code)).toBeTruthy();
  click('Copy');
  await screen.findByText(/copy it manually/);
  click('Copy');
  await screen.findByText('Patient ID copied.');
  expect(writeText).toHaveBeenCalledWith(code);
  click('Go to summary');
  expect(finish).toHaveBeenCalledTimes(1);
});

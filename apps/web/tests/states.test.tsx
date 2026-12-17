// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StatusPage } from '../src/States.js';
import { problem, readResponse } from '../src/journal/client.js';
afterEach(cleanup);
it('announces loading and provides a retry action after startup failure', () => {
  const retry = vi.fn();
  const { rerender } = render(<StatusPage mode="loading" />);
  expect(screen.getByRole('status').textContent).toContain('Opening Sweety');
  rerender(<StatusPage mode="failed" retry={retry} message="Try later" />);
  expect(screen.getByRole('alert').textContent).toContain('Try later');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(retry).toHaveBeenCalledOnce();
});
it('links unknown URLs back to the app', () => {
  render(<StatusPage mode="missing" />);
  expect(screen.getByRole('heading').textContent).toBe('Page not found');
  expect(screen.getByRole('link').getAttribute('href')).toBe('/');
});
it('hides internal server errors and distinguishes malformed responses', async () => {
  await expect(
    readResponse(Response.json({ message: 'private SQL details' }, { status: 500 })),
  ).rejects.toThrow(/temporarily unavailable/);
  await expect(readResponse(new Response('not JSON'))).rejects.toThrow(
    /unexpected response/,
  );
  expect(problem(new DOMException('Timeout', 'TimeoutError'))).toContain('timed out');
});

// @vitest-environment jsdom
import { ReadingFlow } from '../src/journal/ReadingFlow.js';
import React from 'react';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, it, expect, vi } from 'vitest';
import { Editor, type Draft } from '../src/journal/Editor.js';
import type { Entry } from '@sweety/shared';

// jsdom has no native modal lifecycle. Keep the real form and picker controls.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const date = '2026-10-15';
const entry: Entry = {
  id: 'ba91fb45-484d-4bad-b692-9b4a86326775',
  date,
  slot: 'fasting',
  value: 120,
  note: null,
  time: null,
};
function setup(draft: Draft = { date, slot: 'fasting' }) {
  const done = vi.fn(),
    request = vi.fn();
  vi.stubGlobal('fetch', request);
  render(<Editor draft={draft} today={date} close={vi.fn()} done={done} />);
  return { done, request };
}
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));
const fill = (value: string) =>
  fireEvent.input(screen.getByLabelText('Glucose value'), { target: { value } });
it.each(['', '39', '601', '40.5', 'abc'])(
  'rejects invalid glucose "%s" before submission',
  (value) => {
    const { request } = setup();
    fill(value);
    click('Save');
    expect(screen.getByRole('alert').textContent).toContain(
      value ? 'whole number between 40 and 600' : 'Please enter a glucose value',
    );
    expect(document.activeElement).toBe(screen.getByLabelText('Glucose value'));
    expect(request).not.toHaveBeenCalled();
  },
);
it.each([40, 600])(
  'submits %i once with the selected slot and trimmed note',
  async (value) => {
    const { request, done } = setup();
    request.mockResolvedValue(
      Response.json({ ...entry, value, slot: 'lunch', note: 'Walk' }),
    );
    fill(String(value));
    click(/^Time slot,/);
    click('After lunch');
    click('Add a note');
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: ' Walk ' } });
    click('Save');
    expect(screen.getByRole('button', { name: 'Saving…' }).hasAttribute('disabled')).toBe(
      true,
    );
    await waitFor(() => expect(done).toHaveBeenCalledWith(date, 'Reading saved'));
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0]?.[0]).toBe('/readings');
    expect(JSON.parse(request.mock.calls[0]?.[1].body)).toEqual({
      date,
      value,
      slot: 'lunch',
      note: 'Walk',
    });
  },
);
it('disables tomorrow and rejects a future draft', () => {
  const { request } = setup({ date: '2026-10-16', slot: 'lunch' });
  fill('100');
  click('Save');
  expect(screen.getByText('Date cannot be in the future.')).toBeTruthy();
  click(/^Date,/);
  expect(
    screen.getByRole('button', { name: '16 Oct 2026' }).hasAttribute('disabled'),
  ).toBe(true);
  expect(request).not.toHaveBeenCalled();
});
it.each([
  'You already have an After lunch reading for this date.',
  'You can add only 4 readings per day.',
])('retains input after a conflict and allows retry: %s', async (message) => {
  const { request, done } = setup();
  request
    .mockResolvedValueOnce(Response.json({ message }, { status: 409 }))
    .mockResolvedValueOnce(Response.json(entry));
  fill('120');
  click('Save');
  await screen.findByText(message);
  expect(screen.getByDisplayValue('120')).toBeTruthy();
  click('Save');
  await waitFor(() => expect(done).toHaveBeenCalledOnce());
});
it('recovers from a non-JSON outage without losing edits', async () => {
  const { request, done } = setup({ ...entry, entry });
  request
    .mockResolvedValueOnce(new Response('<html>gateway</html>', { status: 502 }))
    .mockResolvedValueOnce(Response.json({ ...entry, value: 150 }));
  fill('150');
  click('Save');
  await screen.findByText(/temporarily unavailable/);
  expect(screen.getByDisplayValue('150')).toBeTruthy();
  click('Save');
  await waitFor(() => expect(done).toHaveBeenCalledWith(date, 'Reading updated'));
  expect(request).toHaveBeenLastCalledWith(
    '/readings/' + entry.id,
    expect.objectContaining({ method: 'PATCH' }),
  );
});
it('requires confirmation to delete and permits retry after connection loss', async () => {
  const { request, done } = setup({ ...entry, entry });
  request
    .mockRejectedValueOnce(new TypeError('network'))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  click('Delete reading');
  expect(request).not.toHaveBeenCalled();
  click('Delete');
  await screen.findByText(/Could not reach Sweety/);
  click('Delete');
  await waitFor(() => expect(done).toHaveBeenCalledWith(date, 'Reading deleted'));
});
it('moves through the calendar by day and week and stops at today', () => {
  setup({ date: '2026-10-07', slot: 'fasting' });
  click(/^Date,/);
  const day = (label: string) => screen.getByRole('button', { name: label });
  fireEvent.keyDown(day('7 Oct 2026'), { key: 'ArrowDown' });
  expect(document.activeElement).toBe(day('14 Oct 2026'));
  fireEvent.keyDown(day('14 Oct 2026'), { key: 'ArrowRight' });
  fireEvent.keyDown(day('15 Oct 2026'), { key: 'ArrowRight' });
  expect(document.activeElement).toBe(day('15 Oct 2026'));
});
it('offers one tab stop per clock column and arrow selection', () => {
  const timed = { ...entry, time: '08:59' };
  setup({ ...timed, entry: timed });
  click(/^Time,/);
  const options = screen.getAllByRole('button', { name: /^(Hour|Minute) / });
  expect(options.filter((o) => o.tabIndex === 0)).toHaveLength(2);
  fireEvent.keyDown(screen.getByRole('button', { name: 'Minute 59' }), {
    key: 'ArrowDown',
  });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Minute 00' }));
  click('Set 08:00');
  expect(screen.getByRole('button', { name: /^Time, 8:00/ })).toBeTruthy();
});
it('shows only edit choices for a full day, confirms before editing, and never creates a fifth reading', async () => {
  const week = (['fasting', 'breakfast', 'lunch', 'dinner'] as const).map((slot, i) => ({
    ...entry,
    slot,
    id: String(i),
  }));
  const request = vi
    .fn()
    .mockResolvedValue(Response.json({ ...entry, value: 130, edited: true }));
  vi.stubGlobal('fetch', request);
  const done = vi.fn();
  render(
    <ReadingFlow
      draft="full"
      summary={{ week, today: date, date, timezone: 'UTC', streak: 1 }}
      close={vi.fn()}
      done={done}
    />,
  );
  expect(screen.queryByLabelText('Glucose value')).toBeNull();
  expect(screen.getAllByRole('button', { name: /Edit/ })).toHaveLength(4);
  click(/After lunch/);
  expect(screen.queryByLabelText('Glucose value')).toBeNull();
  click('Cancel');
  expect(request).not.toHaveBeenCalled();
  click(/After lunch/);
  click('Continue to edit');
  expect(screen.queryByText('Delete reading')).toBeNull();
  fill('130');
  click('Save');
  await waitFor(() => expect(done).toHaveBeenCalledOnce());
  expect(request).toHaveBeenCalledWith(
    '/readings/2',
    expect.objectContaining({ method: 'PATCH' }),
  );
});
it('disables future time choices today but leaves earlier hours available', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    vi.setSystemTime(new Date('2026-10-15T11:43:30Z'));
    render(
      <Editor
        draft={{ date, slot: 'lunch' }}
        today={date}
        timezone="Asia/Kolkata"
        done={vi.fn()}
        close={vi.fn()}
      />,
    );
    click(/^Time,/);
    const disabled = (name: string) =>
      screen.getByRole('button', { name }).hasAttribute('disabled');
    expect(disabled('Hour 18')).toBe(true);
    click('Hour 17');
    expect(disabled('Minute 14')).toBe(true);
    expect(disabled('Minute 13')).toBe(false);
    click('Hour 16');
    expect(disabled('Minute 59')).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});

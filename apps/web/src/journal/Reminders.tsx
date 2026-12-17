import React, { useState } from 'react';
import { reminderProfile, type ReminderProfile } from '@sweety/shared';
import { journalRequest, problem, useResource, displayTime } from './client.js';
import { TimePicker } from './Pickers.js';

export function Reminders() {
  const [version, retry] = useState(0);
  const { data, error } = useResource('/care/reminder', reminderProfile, version);
  if (error)
    return (
      <p role="alert">
        {error} <button onClick={() => retry(version + 1)}>Retry</button>
      </p>
    );
  if (!data)
    return <div className="skeleton" role="status" aria-label="Loading reminders" />;
  return <Preferences initial={data} />;
}
function Preferences({ initial }: { initial: ReminderProfile }) {
  const [enabled, toggle] = useState(initial.reminderEnabled);
  const [time, setTime] = useState(initial.reminderTime);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(next: boolean, value: string) {
    if (!value) {
      setError('Choose a time or switch off daily reminders.');
      return;
    }
    const old = { enabled, time };
    toggle(next);
    setTime(value);
    setBusy(true);
    setError('');
    try {
      await journalRequest('/care/reminder', 'POST', {
        reminderEnabled: next,
        reminderTime: value,
      });
    } catch (e) {
      toggle(old.enabled);
      setTime(old.time);
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="reminders">
      <header>
        <h2>Daily reminder</h2>
        <button
          type="button"
          role="switch"
          aria-label="Daily reminder"
          aria-checked={enabled}
          disabled={busy}
          onClick={() => void save(!enabled, time)}
        >
          <span />
        </button>
      </header>
      <p>
        Get an inbox reminder if you’ve logged fewer than four readings. If the time has
        passed, you may get one today.
      </p>
      <fieldset disabled={busy || !enabled}>
        <header>
          Reminder time{' '}
          {enabled ? (
            <TimePicker
              required
              value={time}
              label="Reminder time"
              onChange={(v) => void save(true, v)}
            />
          ) : (
            <span>{displayTime(time)}</span>
          )}
        </header>
      </fieldset>
      <small>
        {enabled ? initial.timezone : 'Turn on reminders to change the time.'}
      </small>
      {busy && <p role="status">Saving…</p>}
      {error && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
    </section>
  );
}

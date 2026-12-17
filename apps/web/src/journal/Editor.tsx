import { Choice, DatePicker, TimePicker, slotOptions } from './Pickers.js';
import { Icon } from '../visuals.js';
import React, { useEffect, useRef, useState } from 'react';
import {
  localDay,
  localMinute,
  measurementSchema,
  dayView,
  summaryResult,
  slotLabels,
  type Entry,
  type Slot,
} from '@sweety/shared';
import { displayDate, journalRequest, problem, saveEntry } from './client.js';

export type Draft = { date: string; slot: Slot; entry?: Entry };
export function Editor({
  draft,
  today,
  timezone,
  initialSummary,
  showFull,
  editOnly = false,
  close,
  done,
}: {
  draft: Draft;
  today: string;
  timezone?: string;
  initialSummary?: ReturnType<typeof summaryResult.parse>;
  showFull?: (summary: ReturnType<typeof summaryResult.parse>) => void;
  editOnly?: boolean;
  close: () => void;
  done: (date: string, message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const { entry } = draft;
  const [date, setDate] = useState(draft.date);
  const [slot, setSlot] = useState<string>(draft.slot);
  const [summary, setSummary] = useState(initialSummary);
  const [checking, check] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!timezone) return;
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, [timezone]);
  const limit =
    timezone && localDay(timezone, now) === date ? localMinute(timezone, now) : '23:59';
  const options =
    summary?.date === date
      ? slotOptions.filter(
          (option) =>
            !dayView(summary).rows.some(
              (row) => row.slot === option.value && row.id !== entry?.id,
            ),
        )
      : slotOptions;
  async function changeDate(next: string) {
    setError('');
    if (next === date) return;
    if (!initialSummary) {
      setDate(next);
      return;
    }
    check(true);
    try {
      const result = summaryResult.parse(
        await journalRequest('/readings/summary?date=' + next),
      );
      const { free, rows } = dayView(result);
      if (!free && !rows.some((row) => row.id === entry?.id)) {
        if (!entry && showFull) {
          showFull(result);
          return;
        }
        setError('You can add only 4 readings per day. Choose another date.');
        return;
      }
      if (free && rows.some((row) => row.slot === slot && row.id !== entry?.id))
        setSlot(free);
      setSummary(result);
      setDate(next);
    } catch (e) {
      setError(problem(e));
    } finally {
      check(false);
    }
  }
  const [time, setTime] = useState(entry?.time ?? '');
  const [note, setNote] = useState(entry?.note ?? '');
  const [expanded, expand] = useState(Boolean(entry?.note));
  useEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    input.current?.focus();
    return () => panel?.close();
  }, []);
  async function submit(form: HTMLFormElement) {
    if (pending || checking) return;
    setError('');
    const data = new FormData(form);
    const instant = new Date();
    const parsed = measurementSchema(
      timezone ? localDay(timezone, instant) : today,
      timezone ? localMinute(timezone, instant) : '23:59',
    ).safeParse({
      ...Object.fromEntries(data),
      time: data.get('time') || undefined,
      note: data.get('note') || undefined,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(issue?.message ?? 'Check your reading.');
      const field = form.elements.namedItem(String(issue?.path[0]));
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    setPending(true);
    try {
      const fields = parsed.data;
      const row = await saveEntry(
        entry?.id,
        entry
          ? { ...fields, time: fields.time ?? null, note: fields.note ?? null }
          : fields,
      );
      done(row.date, entry ? 'Reading updated' : 'Reading saved');
    } catch (e) {
      setPending(false);
      setError(problem(e));
    }
  }
  async function remove(row: Entry) {
    setPending(true);
    setError('');
    try {
      await journalRequest('/readings/' + row.id, 'DELETE');
      done(row.date, 'Reading deleted');
    } catch (e) {
      setPending(false);
      setError(problem(e));
    }
  }
  return (
    <dialog
      className="editor"
      ref={dialog}
      aria-label={confirm ? 'Delete reading' : entry ? 'Edit reading' : 'Add reading'}
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) {
          if (confirm) setConfirm(false);
          else close();
        }
      }}
    >
      <form
        hidden={confirm}
        aria-busy={pending}
        onInput={() => setError('')}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit(e.currentTarget);
        }}
      >
        <header>
          <button disabled={pending} type="button" onClick={close}>
            Cancel
          </button>
          <h2>{entry ? 'Edit reading' : 'Add reading'}</h2>
          <button disabled={pending || checking}>
            {checking ? 'Checking…' : pending ? 'Saving…' : 'Save'}
          </button>
        </header>
        <label className="number">
          <input
            disabled={pending}
            ref={input}
            name="value"
            aria-label="Glucose value"
            aria-describedby="entry-error"
            inputMode="numeric"
            placeholder="—"
            defaultValue={entry?.value}
            required
          />
          mg/dL
        </label>
        <div inert={pending || checking} className="paper">
          <div>
            Date
            <DatePicker
              name="date"
              label="Date"
              value={date}
              today={today}
              onChange={(v) => void changeDate(v)}
            />
          </div>
          <div>
            Time slot
            <Choice
              name="slot"
              label="Time slot"
              options={options}
              value={slot}
              onChange={(v) => {
                setSlot(v);
                setError('');
              }}
            />
          </div>
          <div>
            Time
            <TimePicker
              limit={limit}
              name="time"
              label="Time"
              value={time}
              onChange={(v) => {
                setTime(v);
                setError('');
              }}
            />
          </div>
        </div>
        <section inert={pending} className="note-panel">
          <button
            type="button"
            aria-controls="note-content"
            aria-expanded={expanded}
            onClick={() => expand(!expanded)}
          >
            <Icon name="note" />
            {note ? 'Note' : 'Add a note'}
            <Icon name="down" />
          </button>
          <div hidden={!expanded} id="note-content">
            <textarea
              name="note"
              aria-label="Note"
              placeholder="Add context for this reading…"
              maxLength={250}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <footer>
              <small>Visible to your authorized doctors</small>
              <small>{note.length}/250</small>
            </footer>
          </div>
        </section>
        {entry && !editOnly && (
          <button
            className="danger"
            type="button"
            disabled={pending}
            onClick={() => {
              setError('');
              setConfirm(true);
            }}
          >
            Delete reading
          </button>
        )}
      </form>
      {entry && confirm && (
        <section>
          <h2>Delete this reading?</h2>
          <p>
            {displayDate(entry.date)} · {slotLabels[entry.slot]} · {entry.value} mg/dL
          </p>
          <p>This permanently deletes the reading and its note.</p>
          <header>
            <button
              autoFocus
              disabled={pending}
              onClick={() => {
                setError('');
                setConfirm(false);
              }}
            >
              Cancel
            </button>
            <button
              disabled={pending}
              className="danger"
              onClick={() => void remove(entry)}
            >
              {pending ? 'Deleting…' : 'Delete'}
            </button>
          </header>
        </section>
      )}
      <div id="entry-error" role="alert" className="danger">
        {error}
      </div>
    </dialog>
  );
}

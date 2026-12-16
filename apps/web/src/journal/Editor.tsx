import React, { useEffect, useRef, useState } from 'react';
import { readingSchema, slotLabels, slots, type Entry, type Slot } from '@sweety/shared';
import { displayDate, journalRequest, problem, saveEntry } from './client.js';

export type Draft = { date: string; slot: Slot; entry?: Entry };
export function Editor({
  draft,
  today,
  close,
  done,
}: {
  draft: Draft;
  today: string;
  close: () => void;
  done: (date: string, message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const { entry } = draft;
  useEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    input.current?.focus();
    return () => panel?.close();
  }, []);
  async function submit(form: HTMLFormElement) {
    if (pending) return;
    setError('');
    const data = new FormData(form);
    const parsed = readingSchema(today).safeParse({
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
          <button disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
        </header>
        <label className="number">
          <input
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
        <div className="paper">
          <label>
            Date
            <input
              name="date"
              type="date"
              max={today}
              defaultValue={draft.date}
              required
            />
          </label>
          <label>
            Time slot
            <select name="slot" defaultValue={draft.slot}>
              {slots.map((s) => (
                <option key={s} value={s}>
                  {slotLabels[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Time <input name="time" type="time" defaultValue={entry?.time ?? ''} />
          </label>
        </div>
        <details open={Boolean(entry?.note)}>
          <summary>{entry?.note ? 'Note' : 'Add a note'}</summary>
          <label>
            Visible to your authorized doctors
            <textarea
              name="note"
              aria-label="Note"
              maxLength={250}
              defaultValue={entry?.note ?? ''}
            />
          </label>
        </details>
        {entry && (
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
            <button autoFocus disabled={pending} onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button
              disabled={pending}
              className="danger"
              onClick={() => void remove(entry)}
            >
              Delete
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

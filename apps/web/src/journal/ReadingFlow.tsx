import { useEffect, useRef, useState } from 'react';
import React from 'react';
import { dayView, slotLabels, summaryResult, type Entry } from '@sweety/shared';
import { displayDate } from './client.js';
import { Editor, type Draft } from './Editor.js';

type Summary = ReturnType<typeof summaryResult.parse>;
type Props = {
  summary: Summary;
  draft: Draft | 'full';
  close: () => void;
  done: (date: string, message: string) => void;
};
export function ReadingFlow({ summary, draft, close, done }: Props) {
  const [full, setFull] = useState(draft === 'full' ? summary : undefined);
  const [selected, select] = useState(draft === 'full' ? undefined : draft.entry);
  const [confirmed, confirm] = useState<Entry>();
  const dialog = useRef<HTMLDialogElement>(null);
  const prompt = !!(selected || full) && !confirmed;
  useEffect(() => {
    if (!prompt) return;
    const panel = dialog.current;
    panel?.showModal();
    return () => panel?.close();
  }, [prompt]);
  if (prompt) {
    const back = () => (selected && full ? select(undefined) : close());
    return (
      <dialog
        className="editor edit-choice"
        ref={dialog}
        aria-labelledby="edit-title"
        onCancel={(e) => {
          e.preventDefault();
          back();
        }}
      >
        {selected ? (
          <section>
            <h2 id="edit-title">Edit this reading?</h2>
            <p>
              {displayDate(selected.date)} · {slotLabels[selected.slot]}
            </p>
            <strong>{selected.value} mg/dL</strong>
            <p>
              Saved changes will be marked (edited) for you and your authorized doctors.
            </p>
            <footer>
              <button onClick={back}>Cancel</button>
              <button className="confirm-edit" onClick={() => confirm(selected)}>
                Continue to edit
              </button>
            </footer>
          </section>
        ) : (
          full && (
            <section>
              <h2 id="edit-title">All four readings recorded</h2>
              <p>
                You can add only 4 readings per day. Choose a reading to edit for{' '}
                {displayDate(full.date)}.
              </p>
              <div className="paper">
                {dayView(full).rows.map((row) => (
                  <button key={row.id} className="edit-slot" onClick={() => select(row)}>
                    <span>
                      {slotLabels[row.slot]}
                      {row.edited && ' (edited)'}
                    </span>
                    <strong>{row.value} mg/dL</strong>
                    <span>Edit</span>
                  </button>
                ))}
              </div>
              <footer>
                <button onClick={close}>Cancel</button>
              </footer>
            </section>
          )
        )}
      </dialog>
    );
  }
  const current = confirmed
    ? { entry: confirmed, date: confirmed.date, slot: confirmed.slot }
    : draft;
  if (current === 'full') return null;
  return (
    <Editor
      draft={current}
      today={summary.today}
      timezone={summary.timezone}
      initialSummary={summary}
      editOnly={!!full}
      showFull={setFull}
      close={close}
      done={done}
    />
  );
}

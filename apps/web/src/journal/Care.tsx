import React, { useEffect, useState } from 'react';
import {
  careList,
  needsReview,
  dailyTrend,
  shiftDay,
  slotLabels,
  type CareNotice,
  type Action,
  type Contact,
} from '@sweety/shared';
import { displayDate, problem, journalRequest, useResource } from './client.js';
import { DatePicker } from './Pickers.js';
import { Reports } from './Journal.js';
import { Trend } from './Trend.js';
import './care.css';

const labels = {
  approve: 'Approve',
  decline: 'Decline',
  cancel: 'Cancel request',
  primary: 'Make primary',
  revoke: 'Revoke access',
};
function duration(item: Contact) {
  if (item.expires) return 'Until ' + new Date(item.expires).toLocaleString();
  return item.temporary ? '24 hours from approval' : 'Until revoked';
}
export function Care({
  doctor = false,
  code,
  target,
}: {
  target: CareNotice | undefined;
  doctor?: boolean;
  code?: string;
}) {
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((n) => n + 1);
  const { data, error } = useResource('/care', careList, version);
  const [search, filter] = useState('');
  const [selected, select] = useState('');
  const [date, setDate] = useState('');
  const [temporary, setTemporary] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const [confirm, setConfirm] = useState('');
  useEffect(() => {
    const timer = setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const ready = !!data;
  useEffect(() => {
    if (ready && target) document.getElementById('contact-' + target.version)?.focus();
  }, [ready, target]);
  const current = data?.find((c) => c.id === selected && !c.pending);
  useEffect(() => {
    if (!current?.expires) return;
    const timer = setTimeout(
      refresh,
      Math.max(0, Date.parse(current.expires) - Date.now() + 50),
    );
    return () => clearTimeout(timer);
  }, [current?.expires]);
  async function submit(path: string, body: object, message: string) {
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      await journalRequest('/care/' + path, 'POST', body);
      setNotice(message);
      window.dispatchEvent(new Event('sweety:care'));
    } catch (e) {
      setFailure(problem(e));
    } finally {
      setBusy(false);
      setConfirm('');
      refresh();
    }
  }
  if (error)
    return (
      <section className="paper" role="alert">
        {error} <button onClick={refresh}>Retry</button>
      </section>
    );
  if (!data)
    return (
      <section className="paper skeleton" role="status" aria-label="Loading care team" />
    );
  if (doctor && selected)
    return (
      <>
        <button
          className="back"
          onClick={() => {
            setNotice('');
            setFailure('');
            select('');
          }}
        >
          ‹ All patients
        </button>
        {current?.today ? (
          <>
            <h2>{current.name}</h2>
            <p>Read only · {duration(current)}</p>
            {current.review && (
              <div className="care">
                {needsReview(current) && current.week && (
                  <Trend
                    points={dailyTrend(
                      shiftDay(current.today, -6),
                      current.today,
                      current.week,
                    )}
                  />
                )}
                <section className="paper">
                  <ReviewStatus contact={current} />
                  {needsReview(current) && (
                    <button
                      className="send"
                      disabled={busy}
                      onClick={() =>
                        void submit(
                          'reviews',
                          {
                            action: 'complete',
                            id: current.id,
                            version: current.version,
                            reviewId: current.review?.id,
                            revision: current.revision,
                          },
                          'Patient notified.',
                        )
                      }
                    >
                      Mark reviewed
                    </button>
                  )}
                  <div role="status">{busy ? 'Saving…' : notice}</div>
                  {failure && <p role="alert">{failure}</p>}
                </section>
              </div>
            )}
            <div className="datebar">
              <DatePicker
                label="Report date"
                today={current.today}
                value={date}
                onChange={setDate}
              />
            </div>
            <Reports
              name={current.name}
              choose={setDate}
              date={date}
              endpoint={'/care/reports/' + selected}
              version={version}
              retry={refresh}
            />
          </>
        ) : (
          <p role="alert">Access is no longer available.</p>
        )}
      </>
    );
  const pending = data.filter((c) => c.pending);
  const connected = data.filter(
    (c) => !c.pending && c.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  function card(c: Contact) {
    const actions: Action[] = c.pending
      ? doctor
        ? ['cancel']
        : ['approve', 'decline']
      : doctor
        ? []
        : c.primary || c.temporary
          ? ['revoke']
          : ['primary', 'revoke'];
    return (
      <article id={'contact-' + c.version} tabIndex={-1} className="contact" key={c.id}>
        <div>
          <h3>{c.name}</h3>
          <p>
            {c.primary ? 'Primary doctor · ' : ''}
            {duration(c)}
          </p>
          <ReviewStatus contact={c} />
          {!doctor && c.primary && (
            <p>
              For routine questions only. A review request doesn’t guarantee a reply or
              emergency monitoring.
            </p>
          )}
          {c.pending && !doctor && (
            <p>
              Approval lets this doctor read your full history, reports and notes. They
              cannot edit your readings.
            </p>
          )}
          {doctor && !c.pending && (
            <p>
              {c.latest ? (
                <>
                  <strong>{c.latest.value} mg/dL</strong> · {slotLabels[c.latest.slot]} ·{' '}
                  {displayDate(c.latest.date)}
                  {c.latest.edited && ' (edited)'}
                </>
              ) : (
                'No readings recorded'
              )}
            </p>
          )}
        </div>
        <div className="care-actions">
          {!doctor && c.primary && !needsReview(c) && (
            <button
              className="send"
              disabled={busy}
              onClick={() =>
                void submit(
                  'reviews',
                  {
                    action: 'request',
                    id: c.id,
                    version: c.version,
                    previous: c.review?.id ?? null,
                  },
                  'Review requested.',
                )
              }
            >
              Request review
            </button>
          )}
          {doctor && !c.pending && (
            <button
              onClick={() => {
                setFailure('');
                setNotice('');
                select(c.id);
                setDate(c.today ?? '');
              }}
            >
              View reports
            </button>
          )}
          {actions.map((action) => {
            const key = c.version + action;
            const run = () =>
              void submit(
                'decisions',
                { id: c.id, version: c.version, action },
                'Care team updated.',
              );
            if (confirm === key)
              return (
                <div key={key}>
                  <p>
                    {action === 'primary'
                      ? 'Replace the current primary designation with ' + c.name + '?'
                      : 'End access for ' +
                        c.name +
                        '? Previously viewed information cannot be recalled.'}
                  </p>
                  <button disabled={busy} onClick={() => setConfirm('')}>
                    Keep current access
                  </button>
                  <button disabled={busy} onClick={run}>
                    Confirm
                  </button>
                </div>
              );
            return (
              <button
                key={key}
                disabled={busy}
                className={action === 'revoke' ? 'danger' : ''}
                onClick={() =>
                  action === 'primary' || action === 'revoke' ? setConfirm(key) : run()
                }
              >
                {labels[action]}
              </button>
            );
          })}
        </div>
      </article>
    );
  }
  return (
    <div className="care">
      {target && data.every((c) => c.version !== target.version) && (
        <p role="status" className="paper">
          This notification is from an earlier access state.{' '}
          {data.some((c) => c.id === target.contactId)
            ? 'See the current connection below.'
            : 'There is no current request or access for this connection.'}
        </p>
      )}
      {doctor ? (
        <>
          <h1>Patients</h1>
          <form
            className="paper"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              void submit(
                'requests',
                { patientCode: new FormData(form).get('code'), temporary },
                'Request sent. Waiting for patient approval.',
              );
            }}
          >
            <h2>Request access</h2>
            <p>Use the exact ID shared by your patient.</p>
            <input
              required
              name="code"
              aria-label="Patient ID"
              placeholder="SW-XXXXXX-XXXXXX"
            />
            <div className="segments">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  aria-pressed={temporary === v}
                  onClick={() => setTemporary(v)}
                >
                  {v ? '24 hours' : 'Ongoing'}
                </button>
              ))}
            </div>
            <button className="send" disabled={busy}>
              Send request
            </button>
          </form>
        </>
      ) : (
        <section className="paper">
          <h2>Your patient ID</h2>
          <strong>{code}</strong>
          <p>Share this ID with your doctor. You decide who gets access.</p>
        </section>
      )}
      <div role="status">{busy ? 'Saving…' : notice}</div>
      {failure && (
        <p role="alert" className="danger">
          {failure}
        </p>
      )}
      <section className="paper">
        <header>
          <h2>Requests · {pending.length}</h2>
          <button onClick={refresh}>Refresh</button>
        </header>
        {pending.length ? pending.map(card) : <p>No pending requests.</p>}
      </section>
      <section className="paper">
        <h2>{doctor ? 'Assigned patients' : 'Your doctors'}</h2>
        {doctor && (
          <input
            type="search"
            aria-label="Search patients"
            placeholder="Search by name"
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
        )}
        {connected.length ? (
          connected.map(card)
        ) : (
          <p>{search ? 'No matching patients.' : 'No active connections yet.'}</p>
        )}
      </section>
    </div>
  );
}

function ReviewStatus({ contact }: { contact: Contact }) {
  const review = contact.review;
  if (!review) return null;
  return (
    <p>
      <strong className="review-label">
        {review.completed ? 'Marked reviewed' : 'Review requested'}
      </strong>{' '}
      · {new Date(review.completed ?? review.requested).toLocaleString()}
      {review.changed && (
        <>
          <br />
          Readings changed since review
        </>
      )}
    </p>
  );
}

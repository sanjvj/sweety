import React, { useState } from 'react';
import { demoResult, demoRoster } from '@sweety/shared';
import { journalRequest, problem, useResource } from './journal/client.js';

export function DemoSettings({ refresh }: { refresh: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function change(action: 'load' | 'clear') {
    setPending(true);
    setError('');
    setMessage('');
    try {
      const { count } = demoResult.parse(
        await journalRequest('/auth/demo/readings', 'POST', { action }),
      );
      setMessage(
        (action === 'load' ? 'Added ' : 'Removed ') + count + ' sample readings.',
      );
      setConfirm(false);
      refresh();
    } catch (e) {
      setError(problem(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="demo-settings">
      <h2>Demo settings</h2>
      <p>
        {confirm
          ? 'Remove all unedited samples from this shared patient demo? Added and edited readings will stay.'
          : 'Load 90 days of samples into empty slots. Existing readings stay in place.'}
      </p>
      <div>
        <button
          disabled={pending}
          onClick={() => (confirm ? setConfirm(false) : void change('load'))}
        >
          {confirm ? 'Cancel' : 'Load demo data'}
        </button>
        <button
          className="danger"
          disabled={pending}
          onClick={() => (confirm ? void change('clear') : setConfirm(true))}
        >
          {confirm ? 'Confirm removal' : 'Clear demo data'}
        </button>
      </div>
      <p role="status">{pending ? 'Updating samples…' : message}</p>
      {error && (
        <p className="danger" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
export function DemoPatients() {
  const [version, setVersion] = useState(0);
  const { data, error } = useResource('/auth/demo/patients', demoRoster, version);
  return (
    <section className="demo-list">
      <h2>Assigned patients</h2>
      {error ? (
        <div role="alert">
          {error} <button onClick={() => setVersion(version + 1)}>Retry</button>
        </div>
      ) : !data ? (
        <div role="status" className="animate-pulse h-20 bg-wash rounded-xl">
          Loading patients…
        </div>
      ) : !data.length ? (
        <p>No active approvals yet.</p>
      ) : (
        data.map((row) => (
          <article key={row.name}>
            <div>
              <strong>{row.name}</strong>
              <p>
                {row.primary
                  ? 'Primary doctor'
                  : row.temporary
                    ? 'Temporary access'
                    : 'Approved'}
              </p>
            </div>
            <span>{row.count} readings</span>
          </article>
        ))
      )}
    </section>
  );
}

import { Appearance } from './Appearance.js';
import { Journal } from './journal/Journal.js';
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { authError, viewer, type Viewer } from '@sweety/shared';
import './style.css';
import { Brand, Icon, Preview } from './visuals.js';

async function request(path: string, body?: object) {
  const response = await fetch(
    '/auth/' + path,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data: unknown = await response.json();
  if (!response.ok) throw new Error(authError.parse(data).message);
  return viewer.nullable().parse(data);
}
function Field({
  label,
  name,
  type = 'text',
  autoComplete,
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete: string;
}) {
  const [visible, toggle] = useState(false);
  return (
    <div>
      <label htmlFor={name} className="field-label">
        {label}
      </label>
      <div className="control">
        <Icon
          name={type === 'password' ? 'lock' : name === 'name' ? 'person' : 'email'}
        />
        <input
          required
          placeholder={
            name === 'confirmPassword'
              ? 'Re-enter your password'
              : name === 'name'
                ? 'Enter your name'
                : name === 'email'
                  ? 'Enter your email'
                  : autoComplete === 'new-password'
                    ? 'At least 8 characters'
                    : 'Enter your password'
          }
          id={name}
          name={name}
          type={visible ? 'text' : type}
          autoComplete={autoComplete}
        />
        {type === 'password' && (
          <button
            type="button"
            aria-label={(visible ? 'Hide ' : 'Show ') + label}
            aria-pressed={visible}
            onClick={() => toggle(!visible)}
          >
            <Icon name="eye" slash={visible} />
          </button>
        )}
      </div>
    </div>
  );
}
function App() {
  const [user, setUser] = useState<Viewer | null | undefined>();
  const [register, setRegister] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(path: string, body?: object) {
    setBusy(true);
    setError('');
    try {
      setUser(await request(path, body));
    } catch (e) {
      setError(
        e instanceof Error && e.name === 'Error'
          ? e.message
          : 'Could not connect. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void send('me');
    const expire = () => {
      setUser(null);
      setRegister(false);
      setError('Session expired. Sign in again.');
    };
    window.addEventListener('sweety:expired', expire);
    return () => window.removeEventListener('sweety:expired', expire);
  }, []);
  const feedback = error && (
    <p role="alert" className="text-accent">
      {error}
    </p>
  );
  if (user === undefined)
    return (
      <main className="mx-auto mt-20 max-w-sm">
        {error ? (
          <>
            {feedback}
            <button onClick={() => void send('me')}>Retry</button>
          </>
        ) : (
          <div role="status" className="animate-pulse h-52 bg-wash rounded-3xl">
            Loading Sweety…
          </div>
        )}
      </main>
    );
  if (user?.patient)
    return (
      <Journal
        name={user.name}
        code={user.patient.code}
        feedback={feedback}
        busy={busy}
        logout={() => {
          setRegister(false);
          void send('logout', {});
        }}
      />
    );
  if (user)
    return (
      <main className="max-w-lg mx-auto mt-20 space-y-6 p-6">
        <Brand />
        <h1 className="text-4xl font-bold">Welcome, {user.name}</h1>
        <p>Doctor account</p>
        {feedback}
        <button
          disabled={busy}
          className="action"
          onClick={() => void send('logout', {})}
        >
          Sign out
        </button>
      </main>
    );
  const title = register ? 'Create account' : 'Sign in';
  return (
    <main className={'auth ' + (register ? 'signup' : 'signin')}>
      <Appearance />
      <Preview />
      <section className="panel">
        <Brand />
        <h1>{register ? title : 'Welcome back'}</h1>
        <p className="subtitle">
          {register
            ? 'Start tracking your daily readings.'
            : 'Sign in to see your latest readings.'}
        </p>
        <form
          key={title}
          className="fields"
          onSubmit={(event) => {
            event.preventDefault();
            const data = Object.fromEntries(new FormData(event.currentTarget));
            void send(
              register ? 'register' : 'login',
              register
                ? { ...data, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }
                : data,
            );
          }}
        >
          {register && <Field label="Full name" name="name" autoComplete="name" />}
          <Field label="Email address" name="email" type="email" autoComplete="email" />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete={register ? 'new-password' : 'current-password'}
          />
          {register && (
            <>
              <Field
                label="Confirm password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
              />
            </>
          )}
          {feedback}
          <button disabled={busy} className="action">
            {busy ? 'Please wait…' : title}
          </button>
        </form>
        <p className="switch">
          {register ? 'Already have an account?' : 'New to Sweety?'}{' '}
          <button
            disabled={busy}
            className="font-semibold text-accent"
            onClick={() => {
              setRegister(!register);
              setError('');
            }}
          >
            {register ? 'Sign in' : 'Create account'}
          </button>
        </p>
        {!register && (
          <div className="explore">
            <h2>Explore with sample data</h2>
            <div className="grid grid-cols-2 gap-4">
              {(['Patient', 'Doctor'] as const).map((role) => (
                <button
                  type="button"
                  key={role}
                  onClick={() =>
                    document
                      .querySelector<HTMLDialogElement>('#tour-' + role)
                      ?.showModal()
                  }
                >
                  <Icon name={role === 'Patient' ? 'person' : 'doctor'} />
                  {role} demo
                </button>
              ))}
            </div>
            {['Patient', 'Doctor'].map((role) => (
              <dialog key={role} id={'tour-' + role} aria-label={role + ' demo'}>
                <h2>{role} demo preview</h2>
                <p>
                  {role === 'Patient'
                    ? 'Track four readings each day and share reports with a doctor you approve.'
                    : 'Review reports only after the patient approves your request.'}
                </p>
                <p>Interactive demo accounts are coming soon.</p>
                <form method="dialog">
                  <button className="action">Close</button>
                </form>
              </dialog>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
const root = document.getElementById('root');
if (!root) throw new Error('Missing root');
createRoot(root).render(<App />);

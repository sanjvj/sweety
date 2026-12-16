import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { authError, viewer, type Viewer } from '@sweety/shared';
import './style.css';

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
      <label htmlFor={name} className="block font-semibold mb-2">
        {label}
      </label>
      <div className="relative">
        <input
          required
          id={name}
          name={name}
          type={visible ? 'text' : type}
          autoComplete={autoComplete}
        />
        {type === 'password' && (
          <button
            type="button"
            aria-label={(visible ? 'Hide ' : 'Show ') + label}
            className="absolute right-4 inset-y-0 text-accent text-sm"
            onClick={() => toggle(!visible)}
          >
            {visible ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
    </div>
  );
}
function Brand() {
  return (
    <div className="flex items-center gap-3 font-bold text-3xl tracking-tight">
      <span className="block bg-highlight rounded-full rounded-tl-none rotate-45 size-6" />
      Sweety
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
  if (user)
    return (
      <main className="max-w-lg mx-auto mt-20 space-y-6 p-6">
        <Brand />
        <h1 className="text-4xl font-bold">Welcome, {user.name}</h1>
        <p>
          {user.patient ? 'Your patient ID · ' + user.patient.code : 'Doctor account'}
        </p>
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
    <main className="min-h-screen grid lg:grid-cols-2">
      <aside className="hidden lg:flex flex-col justify-center bg-wash p-16 gap-14">
        <Brand />
        <h2 className="text-7xl font-bold tracking-tighter">
          Your day in
          <br />
          readings.
        </h2>
        <div className="bg-canvas p-8 rounded-3xl space-y-3">
          <b>Glucose</b>
          <div>
            <strong className="text-6xl">126</strong> mg/dL
          </div>
          <p>After lunch</p>
          <svg viewBox="0 0 360 80" className="text-highlight w-full" aria-hidden="true">
            <path
              d="M0 65 Q60 60 100 29 T210 27 T360 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
            />
          </svg>
          <small>Sample data</small>
        </div>
      </aside>
      <section className="mx-auto my-auto w-full max-w-md px-6 py-12 space-y-7">
        <div className="lg:hidden">
          <Brand />
        </div>
        <h1 className="text-4xl font-bold tracking-tight">
          {register ? title : 'Welcome back'}
        </h1>
        <form
          key={title}
          className="space-y-5"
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
              <small>Use at least 8 characters.</small>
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
        <p className="text-muted">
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
      </section>
    </main>
  );
}
const root = document.getElementById('root');
if (!root) throw new Error('Missing root');
createRoot(root).render(<App />);

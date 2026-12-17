import { Journey } from './Journey.js';
import type { CareNotice } from '@sweety/shared';
import { Inbox } from './journal/Inbox.js';
import { Care } from './journal/Care.js';
import { demoEnabled } from '@sweety/shared';
import { AppBoundary, StatusPage } from './States.js';
import { useResource, readResponse, problem } from './journal/client.js';
import { Appearance } from './Appearance.js';
import { Journal } from './journal/Journal.js';
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { viewer, type Viewer } from '@sweety/shared';
import './style.css';
import { Brand, Icon, Preview } from './visuals.js';

async function request(path: string, body?: object) {
  const response = await fetch(
    '/auth/' + path,
    body
      ? {
          signal: AbortSignal.timeout(20000),
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : { signal: AbortSignal.timeout(20000) },
  );
  const data = await readResponse(response);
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
function readResetLink() {
  if (!location.hash.startsWith('#reset=')) return null;
  const token = location.hash.slice(7);
  history.replaceState(null, '', location.pathname + location.search);
  return token;
}
function Recovery({ token, back }: { token: string; back: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  return (
    <main className="auth signin">
      <Appearance />
      <Preview />
      <section className="panel">
        <Brand />
        <h1>{done ? 'Password updated' : 'New password'}</h1>
        <p className="subtitle" role="status">
          {done
            ? 'Sign in with your new password. All previous sessions have ended.'
            : 'Choose a password of at least 8 characters.'}
        </p>
        {!done && (
          <form
            className="fields"
            onSubmit={async (e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              setBusy(true);
              setError('');
              try {
                await request('reset', { ...data, token });
                setDone(true);
              } catch (err) {
                setError(problem(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Field
              label="New password"
              name="password"
              type="password"
              autoComplete="new-password"
            />
            <Field
              label="Confirm password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
            />
            {error && (
              <p role="alert" className="text-accent">
                {error}
              </p>
            )}
            <button className="action" disabled={busy}>
              {busy ? 'Please wait…' : 'Update password'}
            </button>
          </form>
        )}
        <p className="switch">
          <button disabled={busy} className="font-semibold text-accent" onClick={back}>
            Back to sign in
          </button>
        </p>
      </section>
    </main>
  );
}
function App() {
  const [journey, showJourney] = useState(false);
  const [token, setToken] = useState(readResetLink);
  const [forgot, setForgot] = useState(false);
  const [target, setTarget] = useState<CareNotice>();
  const { data: showDemo } = useResource('/auth/demo', demoEnabled, 0);
  const [user, setUser] = useState<Viewer | null | undefined>();
  const [register, setRegister] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(path: string, body?: object) {
    setBusy(true);
    setError('');
    try {
      setTarget(undefined);
      const next = await request(path, body);
      setForgot(false);
      showJourney(path === 'register');
      setUser(next);
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void send('me');
    const changed = () => {
      const link = readResetLink();
      if (link !== null) setToken(link);
    };
    window.addEventListener('hashchange', changed);
    const expire = () => {
      setUser(null);
      setRegister(false);
      setError('Session expired. Sign in again.');
    };
    window.addEventListener('sweety:expired', expire);
    return () => {
      window.removeEventListener('hashchange', changed);
      window.removeEventListener('sweety:expired', expire);
    };
  }, []);
  const feedback = error && (
    <p role="alert" className="text-accent">
      {error}
    </p>
  );
  if (token !== null)
    return (
      <Recovery
        key={token}
        token={token}
        back={() => {
          setToken(null);
          setForgot(false);
          setRegister(false);
          void send('me');
        }}
      />
    );
  if (user === undefined)
    return error ? (
      <StatusPage mode="failed" message={error} retry={() => void send('me')} />
    ) : (
      <StatusPage mode="loading" />
    );
  if (user?.patient && journey)
    return <Journey code={user.patient.code} finish={() => showJourney(false)} />;
  if (user?.patient)
    return (
      <Journal
        replay={() => showJourney(true)}
        name={user.name}
        code={user.patient.code}
        demo={user.demoKey === 'patient'}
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
      <div className="journal clinic">
        <main>
          <header>
            <Brand />
            <div className="tools">
              <Inbox
                open={(item) => {
                  if (item.kind === 'reminder') return;
                  setTarget(item);
                }}
              />
              <Appearance />
              <button disabled={busy} onClick={() => void send('logout', {})}>
                Sign out
              </button>
            </div>
          </header>
          {feedback}
          <p>
            {user.name}{' '}
            {user.demoKey ? '· Shared doctor demo · Use fictional data only' : ''}
          </p>
          <Care key={target?.id} target={target} doctor />
        </main>
      </div>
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
          {!register && (
            <button
              className="justify-self-end text-sm font-semibold text-accent"
              type="button"
              disabled={busy}
              aria-expanded={forgot}
              onClick={() => setForgot(!forgot)}
            >
              Forgot password?
            </button>
          )}
          {!register && forgot && (
            <p role="status" className="rounded-xl bg-wash p-3 text-sm text-ink">
              Password reset by email will be available in Sweety V2.
            </p>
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
              setForgot(false);
              setRegister(!register);
              setError('');
            }}
          >
            {register ? 'Sign in' : 'Create account'}
          </button>
        </p>
        {!register && showDemo && (
          <div className="explore">
            <h2>Explore with sample data</h2>
            <p className="mb-3 text-sm text-muted">
              Shared demos. Use fictional details only.
            </p>
            <div className="grid grid-cols-2 gap-4">
              {(['Patient', 'Doctor'] as const).map((role) => (
                <button
                  type="button"
                  key={role}
                  disabled={busy}
                  onClick={() => void send('demo', { role: role.toLowerCase() })}
                >
                  <Icon name={role === 'Patient' ? 'person' : 'doctor'} />
                  {role} demo
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
const root = document.getElementById('root');
if (!root) throw new Error('Missing root');
const home = location.pathname === '/' || location.pathname === '/index.html';
if (!home) document.title = 'Page not found · Sweety';
createRoot(root).render(
  <AppBoundary>{home ? <App /> : <StatusPage mode="missing" />}</AppBoundary>,
);

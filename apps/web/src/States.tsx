import React from 'react';
import { Brand } from './visuals.js';

export function StatusPage({
  mode,
  message,
  retry,
}: {
  mode: 'missing' | 'loading' | 'failed' | 'crash';
  message?: string;
  retry?: () => void;
}) {
  const loading = mode === 'loading';
  const missing = mode === 'missing';
  return (
    <main className="status-page">
      <section>
        <Brand />
        {loading ? (
          <div role="status">
            <p>Opening Sweety…</p>
            <div className="skeleton" />
          </div>
        ) : (
          <div role={missing ? undefined : 'alert'}>
            <strong>{missing ? '404' : 'Something went wrong'}</strong>
            <h1>
              {missing
                ? 'Page not found'
                : mode === 'crash'
                  ? 'This page stopped working'
                  : 'Couldn’t open Sweety'}
            </h1>
            <p>
              {message ??
                (missing
                  ? 'This link may be out of date. Return home to continue.'
                  : 'Reload Sweety to continue. Unsaved changes may be lost.')}
            </p>
            {retry ? (
              <button className="action" onClick={retry}>
                Try again
              </button>
            ) : (
              <a className="action" href="/">
                {missing ? 'Back to Sweety' : 'Reload Sweety'}
              </a>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

export class AppBoundary extends React.Component<
  React.PropsWithChildren,
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <StatusPage mode="crash" /> : this.props.children;
  }
}

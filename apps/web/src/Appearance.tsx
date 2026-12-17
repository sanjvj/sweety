import React, { useSyncExternalStore } from 'react';
import { Icon } from './visuals.js';

const system = matchMedia('(prefers-color-scheme: dark)');
const root = document.documentElement;
function apply(mode: string) {
  root.dataset.mode = mode;
  root.dataset.theme = mode === 'system' ? (system.matches ? 'dark' : 'light') : mode;
  window.dispatchEvent(new Event('appearance'));
}
system.addEventListener('change', () => {
  if (root.dataset.mode === 'system') apply('system');
});
function subscribe(listener: () => void) {
  window.addEventListener('appearance', listener);
  return () => window.removeEventListener('appearance', listener);
}
function choose(mode: string) {
  apply(mode);
  try {
    localStorage.setItem('sweety.appearance', mode);
  } catch {
    /* Private browsing may disable storage. */
  }
}
export function Appearance({ settings = false }: { settings?: boolean }) {
  const dark = useSyncExternalStore(subscribe, () => root.dataset.theme) === 'dark';
  const mode = useSyncExternalStore(subscribe, () => root.dataset.mode);
  if (settings)
    return (
      <div className="appearance">
        <h2>Appearance</h2>
        <div className="segments">
          {['System', 'Light', 'Dark'].map((label) => (
            <button
              key={label}
              aria-pressed={label.toLowerCase() === mode}
              onClick={() => choose(label.toLowerCase())}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    );
  const title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button
      className="theme-toggle"
      type="button"
      aria-label={title}
      title={title}
      onClick={() => choose(dark ? 'light' : 'dark')}
    >
      <Icon name={dark ? 'lunch' : 'dinner'} />
    </button>
  );
}

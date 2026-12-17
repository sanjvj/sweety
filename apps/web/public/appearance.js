// Resolve the preference before the first paint, even with storage blocked.
const root = document.documentElement;
let mode = 'system';
try {
  const saved = localStorage.getItem('sweety.appearance');
  if (saved === 'dark' || saved === 'light') mode = saved;
} catch {}
root.dataset.mode = mode;
root.dataset.theme =
  mode === 'system'
    ? matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
    : mode;

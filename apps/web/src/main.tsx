// https://react.dev/reference/react-dom/client/createRoot
import React from 'react';
import { createRoot } from 'react-dom/client';
import { slotLabels } from '@sweety/shared/labels';
const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');
createRoot(root).render(
  <main>
    <h1>Sweety</h1>
    <p>Blood glucose journal · Development preview</p>
    <ul>
      {Object.values(slotLabels).map((label) => (
        <li key={label}>{label}</li>
      ))}
    </ul>
  </main>,
);

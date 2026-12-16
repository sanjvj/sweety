import React from 'react';

const paths = {
  email:
    'M3 4.5h18a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1ZM2 6l10 7L22 6',
  lock: 'M6 10h12q2 0 2 2v8q0 2-2 2H6q-2 0-2-2v-8q0-2 2-2ZM7 10V7a5 5 0 0 1 10 0v3',
  person: 'M17 7a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM3 22a9 8 0 0 1 18 0Z',
  eye: 'M1 12Q12 -5 23 12Q12 29 1 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  doctor:
    'M6 3H3v5a5 5 0 0 0 10 0V3h-3M8 13v3a6 6 0 0 0 12 0v-3M22.5 10.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
};
export function Icon({
  name,
  slash = false,
}: {
  name: keyof typeof paths;
  slash?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
      {slash && <path d="M3 3L21 21" />}
    </svg>
  );
}
function Curve({ small = false }: { small?: boolean }) {
  const points = small
    ? [
        [42, 57],
        [182, 22],
        [321, 44],
      ]
    : [
        [4, 69],
        [62, 54],
        [120, 36],
        [178, 21],
        [236, 40],
        [294, 47],
        [352, 36],
      ];
  const line = small
    ? 'M0 67C16 61 27 57 42 57C110 57 131 22 182 22C231 22 245 44 321 44Q340 44 360 34'
    : 'M4 69C27 63 41 65 62 54S98 45 120 36S159 19 178 21S213 33 236 40S277 48 294 47S337 40 352 36';
  const id = small ? 'brand-fill' : 'trend-fill';
  return (
    <svg aria-hidden="true" viewBox="0 0 360 100" className="curve">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".19" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path fill={'url(#' + id + ')'} d={line + 'V100H0Z'} />
      <path d={line} stroke="currentColor" strokeWidth="2" fill="none" />
      {points.map(([x, y]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r={small ? 6 : 5}
          strokeWidth="2"
          stroke="currentColor"
          fill="var(--color-canvas)"
        />
      ))}
    </svg>
  );
}
export function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 40 48" aria-hidden="true">
        <path
          fill="currentColor"
          d="M18.4 2Q20 -.4 21.6 2C27 11 39 23 39 30C39 41 30 47 20 47S1 41 1 30C1 23 13 11 18.4 2Z"
        />
      </svg>
      Sweety
      <Curve small />
    </div>
  );
}
export function Preview() {
  return (
    <aside className="preview">
      <Brand />
      <h2>
        Your day in
        <br />
        readings.
      </h2>
      <svg
        className="wave"
        viewBox="0 0 700 400"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 398C210 363 407 30 700 2"
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
        />
      </svg>
      <div className="sample">
        <b>Glucose</b>
        <div>
          <strong>126</strong> mg/dL
        </div>
        <p>After lunch</p>
        <Curve />
        <i>Sample data.</i>
      </div>
    </aside>
  );
}

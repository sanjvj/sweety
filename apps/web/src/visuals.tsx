import React from 'react';

const paths = {
  bell: 'M5 10a7 7 0 0 1 14 0v3l2 4H3l2-4zM10 20a2.4 2.4 0 0 0 4 0M12 2v1',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2',
  down: 'M6 9l6 6 6-6',
  check: 'M4 12l5 5L20 6',
  note: 'M4 4h16v12l-5 5H4zM15 21v-5h5M8 9h8M8 13h4',
  fasting: 'M2 18h20M5 21h14M6 15a6 6 0 0 1 12 0M12 3v3M3 7l2 2M21 7l-2 2M1 14h2M21 14h2',
  breakfast:
    'M2 9h15v4a7 7 0 0 1-7 7H9a7 7 0 0 1-7-7ZM17 10h2a3 3 0 0 1 0 6h-2M6 6Q4 4 6 2M10 6Q8 4 10 2M14 6Q12 4 14 2',
  lunch:
    'M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l1.5 1.5M18.5 18.5L20 20M4 20l1.5-1.5M18.5 5.5L20 4',
  dinner: 'M21 15A10 10 0 0 1 9 3a10 10 0 1 0 12 12Z',
  Summary: 'M12 21 3 12C-3 5 7-2 12 6C17-2 27 5 21 12Z',
  History: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v7H7',
  Reports: 'M4 20V12H7V20ZM11 20V7H14V20ZM18 20V3H21V20Z',
  plus: 'M12 3v18M3 12h18',
  add: 'M12 3 3 8v8l9 5 9-5V8l-9-5ZM3 8l9 5 9-5M12 13v8',
  drop: 'M12 2C8 9 5 11 5 15a7 7 0 1 0 14 0c0-4-3-6-7-13Z',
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
      <picture>
        <source media="(max-width: 900px)" srcSet="/brand/compact.svg" />
        <img src="/brand/desktop.svg" alt="Sweety" />
      </picture>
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

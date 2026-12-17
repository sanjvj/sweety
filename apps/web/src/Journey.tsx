import React, { useEffect, useRef, useState } from 'react';
import { Brand, Icon } from './visuals.js';
import { Appearance } from './Appearance.js';
import './journey.css';

const steps = [
  {
    title: 'Welcome to Sweety.',
    text: 'Record your fasting reading and one after each meal. You can add a time or a note to any reading.',
    icons: ['fasting', 'breakfast', 'lunch', 'dinner'],
  },
  {
    title: 'See your patterns.',
    text: 'Follow each reading in Summary. Open Reports to compare a day, the month so far and the previous month.',
    icons: ['calendar', 'Reports'],
  },
  {
    title: 'Your care, connected.',
    text: 'Share your patient ID with a doctor so they can request access. You decide who can see your reports and notes. Revoke access anytime in Care.',
    icons: [],
  },
] as const;

function Illustration({ step }: { step: (typeof steps)[number] }) {
  return (
    <div className="journey-art" aria-hidden="true">
      <svg
        viewBox="0 0 280 170"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="140" cy="85" r="73" opacity=".24" strokeDasharray="3 7" />
        {step === steps[0] ? (
          <>
            <path d="M140 34C128 55 105 79 105 101a35 35 0 0 0 70 0c0-22-23-46-35-67Z" />
            <path d="M117 102a23 23 0 0 0 18 22M129 88q5-10 11-2q6-8 11 2q3 6-11 17q-14-11-11-17Z" />
          </>
        ) : step === steps[1] ? (
          <>
            <path opacity=".35" d="M80 52h120M80 85h120M80 118h120" />
            <path d="M74 110L117 62L161 95L206 50" />
            {[
              [74, 110],
              [117, 62],
              [161, 95],
              [206, 50],
            ].map(([cx, cy]) => (
              <circle key={cx} cx={cx} cy={cy} r="5" fill="var(--color-paper)" />
            ))}
          </>
        ) : (
          <>
            {[66, 214].map((x) => (
              <g key={x} transform={'translate(' + x + ' 85)'}>
                <circle r="46" fill="var(--color-paper)" />
                <path d="M-17-10Q-17-33 0-31Q18-31 17-10L13-8Q12 9 0 10Q-12 9-13-8ZM-8 7V14L-25 20Q-31 22-31 33M8 7V14L25 20Q31 22 31 33" />
                {x === 66 ? (
                  <path d="M-15-11Q-2-11 5-21L16-10M-17-14Q-31 10-22 18M17-14Q31 10 22 18M-10 15Q0 32 10 15" />
                ) : (
                  <path d="M-16-16Q-6-23 0-20T16-21M-15 18v9m-6 10v-5a6 6 0 0 1 12 0v5M14 18v9m4 4a4 4 0 1 1-8 0a4 4 0 1 1 8 0" />
                )}
              </g>
            ))}
            <path
              strokeWidth="4"
              d="M137 95l-5 2a9 9 0 0 1-6-17l7-2q7-2 10 5M143 75l5-2a9 9 0 0 1 6 17l-7 2q-7 2-10-5"
            />
            <path d="M140 49v-7m-12 12-5-6m29 6 5-6" />
          </>
        )}
      </svg>
      {step.icons.map((name) => (
        <span key={name}>
          <Icon name={name} />
        </span>
      ))}
    </div>
  );
}

function PatientId({ code }: { code: string }) {
  const [status, setStatus] = useState<'idle' | 'success' | 'failed'>('idle');
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus('success');
    } catch {
      setStatus('failed');
    }
  }
  return (
    <div>
      <div className="journey-id">
        <div>
          Your patient ID<strong>{code}</strong>
        </div>
        <button onClick={() => void copy()}>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="8" y="7" width="12" height="14" rx="3" />
            <path d="M6 16Q3 16 3 13V6Q3 3 6 3H13Q16 3 16 5" />
          </svg>
          {status === 'success' ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div role="status">
        {status === 'failed'
          ? 'Select the ID above to copy it manually.'
          : status === 'success'
            ? 'Patient ID copied.'
            : 'You can find this ID later in Me.'}
      </div>
    </div>
  );
}

export function Journey({ code, finish }: { code: string; finish: () => void }) {
  const [index, go] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[index] ?? steps[0];
  const last = index === steps.length - 1;
  useEffect(() => {
    heading.current?.focus();
  }, [index]);
  return (
    <main className="journey">
      <header>
        <Brand />
        <Appearance />
      </header>
      <section>
        <nav aria-label="Walkthrough">
          {index > 0 ? <button onClick={() => go(index - 1)}>Back</button> : <span />}
          <span
            className="journey-progress"
            role="img"
            aria-label={`Step ${index + 1} of ${steps.length}`}
          >
            {steps.map((s, i) => (
              <i key={s.title} className={i === index ? 'current' : ''} />
            ))}
          </span>
          {!last && <button onClick={finish}>Skip</button>}
        </nav>
        <Illustration step={step} />
        <div className="journey-copy">
          <h1 ref={heading} tabIndex={-1}>
            {step.title}
          </h1>
          <p>{step.text}</p>
          {last && <PatientId code={code} />}
          <button className="action" onClick={() => (last ? finish() : go(index + 1))}>
            {last ? 'Go to summary' : 'Continue'}
          </button>
        </div>
      </section>
    </main>
  );
}

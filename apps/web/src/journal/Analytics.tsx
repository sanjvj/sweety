import React, { useState } from 'react';
import {
  comparisonRange,
  periods,
  reportView,
  slotLabels,
  type Report,
} from '@sweety/shared';
import { displayDate, displayTime } from './client.js';
import { Icon } from '../visuals.js';
import './analytics.css';

export function Analytics({
  report: r,
  anchor,
  choose,
}: {
  report: Report;
  anchor: string;
  choose: (day: string) => void;
}) {
  const info = r.insights;
  const view = reportView(r);
  const previous = comparisonRange(anchor, r.period);
  return (
    <div className="insights">
      <section className="paper consistency">
        <h2>Recording consistency</h2>
        {info.percent === null ? (
          <p>No completed days in this period since tracking began.</p>
        ) : (
          <div className="completion">
            <div
              className="ring"
              style={{
                backgroundImage:
                  'conic-gradient(var(--color-primary) ' +
                  info.percent +
                  '%, var(--color-rule) 0)',
              }}
            >
              <strong>{info.percent}%</strong>
            </div>
            <div>
              <strong>
                {info.recorded} of {info.possible} readings
              </strong>
              <p>Completed days only</p>
            </div>
          </div>
        )}
        {view.todayCount !== undefined && <p>Today · {view.todayCount} of 4 recorded</p>}
        <h2>Average comparison</h2>
        <p>
          {displayDate(previous.start)}
          {previous.end !== previous.start ? ' – ' + displayDate(previous.end) : ''}
        </p>
        {info.previousAverage === null ? (
          <p>No previous data available</p>
        ) : (
          <p>
            Previous average <strong>{info.previousAverage.toFixed(1)} mg/dL</strong>
            {info.change !== null && (
              <>
                {' '}
                · {info.change > 0 ? '+' : ''}
                {info.change.toFixed(1)}%
              </>
            )}
          </p>
        )}
      </section>
      {r.period !== 'daily' && (
        <section className="paper heat">
          <h2>Recording calendar</h2>
          <p>
            {new Date(r.start).toLocaleDateString('en-GB', {
              month: 'long',
              year: 'numeric',
              timeZone: 'UTC',
            })}
          </p>
          <div className="heat-grid">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
              <small key={d}>{d}</small>
            ))}
            {view.days.map(({ date, count, future }, i) => (
              <button
                key={date}
                disabled={future || count === undefined}
                aria-current={date === info.today ? 'date' : undefined}
                aria-pressed={date === anchor}
                aria-label={
                  displayDate(date) +
                  (count === undefined ? ' outside period' : ' · ' + count + ' readings')
                }
                style={i === 0 ? { gridColumnStart: view.leading + 1 } : undefined}
                data-count={count}
                onClick={() => choose(date)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <div className="heat-key">
            Readings{' '}
            {[0, 1, 2, 3, 4].map((n) => (
              <span data-count={n} key={n}>
                {n}
              </span>
            ))}
          </div>
        </section>
      )}
      <section className="paper slot-means">
        <h2>Average by time slot</h2>
        {view.means.map(({ slot, average, count }) => (
          <div key={slot}>
            <span className={slot}>
              <Icon name={slot} />
            </span>
            <span>
              {slotLabels[slot]}
              <small>
                {count} {count === 1 ? 'reading' : 'readings'}
              </small>
            </span>
            <strong>{average === null ? '—' : average.toFixed(1) + ' mg/dL'}</strong>
          </div>
        ))}
      </section>
    </div>
  );
}
export function Export({ report: r, name }: { report: Report; name: string }) {
  const [notes, include] = useState(false);
  return (
    <>
      <div className="export-controls">
        <label>
          <input
            type="checkbox"
            checked={notes}
            onChange={(e) => include(e.target.checked)}
          />{' '}
          Include notes
        </label>
        <button onClick={() => window.print()}>Print / Save as PDF</button>
      </div>
      <section className="print-heading">
        <h1>Sweety · Glucose report</h1>
        <h2>{name}</h2>
        <p>
          {periods[r.period]} · Generated{' '}
          {new Date().toLocaleDateString('en-GB', { dateStyle: 'long' })}
        </p>
        <p>For record keeping only. This report does not provide medical advice.</p>
      </section>
      <table className="print-log">
        <caption>Reading history</caption>
        <thead>
          <tr>
            <th>Date</th>
            <th>Time slot</th>
            <th>Time</th>
            <th>mg/dL</th>
            {notes && <th>Notes</th>}
          </tr>
        </thead>
        <tbody>
          {r.readings.map((entry) => (
            <tr key={entry.id}>
              <td>{displayDate(entry.date)}</td>
              <td>{slotLabels[entry.slot]}</td>
              <td>{entry.time ? displayTime(entry.time) : '—'}</td>
              <td>{entry.value}</td>
              {notes && <td>{entry.note}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

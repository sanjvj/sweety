import React from 'react';
import { comparisonRange, reportView, slotLabels, type Report } from '@sweety/shared';
import { displayDate } from './client.js';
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
        <dl className="average-periods">
          {[
            { label: 'Report period', range: r, average: r.average },
            { label: 'Compared with', range: previous, average: info.previousAverage },
          ].map(({ label, range, average }) => (
            <div key={label}>
              <dt>
                <span>{label}</span>
                {displayDate(range.start)}
                {range.start !== range.end && ' – ' + displayDate(range.end)}
              </dt>
              <dd>{average === null ? 'No readings' : average.toFixed(1) + ' mg/dL'}</dd>
            </div>
          ))}
        </dl>
        {info.change !== null && (
          <p>
            Change in average{' '}
            <strong>
              {info.change > 0 ? '+' : ''}
              {info.change.toFixed(1)}%
            </strong>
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

import React, { useState } from 'react';
import { dailyTrend, slotLabels, slots, type Slot } from '@sweety/shared';
import { displayDate } from './client.js';
type Points = ReturnType<typeof dailyTrend>;
export function Trend({
  points,
  monthly = false,
}: {
  points: Points;
  monthly?: boolean;
}) {
  const [series, select] = useState<'average' | Slot>('average');
  const [probe, setProbe] = useState<string>();
  const data = points.map((day) => ({
    date: day.date,
    value:
      series === 'average'
        ? day.average
        : (day.items.find((r) => r.slot === series)?.value ?? null),
  }));
  const values = data.flatMap((d) => (d.value === null ? [] : [d.value]));
  const low = Math.max(0, Math.floor((Math.min(...values) - 10) / 20) * 20);
  const high = Math.ceil((Math.max(...values) + 10) / 20) * 20;
  const x = (i: number) => 40 + (data.length === 1 ? 184 : (368 * i) / (data.length - 1));
  const y = (v: number) => 15 + ((high - v) * 144) / (high - low);
  const active = data.find((d) => d.date === probe && d.value !== null);
  return (
    <section className="paper trend">
      <header>
        <h2>{monthly ? 'Glucose trends' : 'Last 7 days'}</h2>
        {monthly && (
          <select
            aria-label="Trend series"
            value={series}
            onChange={(e) => {
              const choice = slots.find((s) => s === e.target.value);
              select(choice ?? 'average');
              setProbe(undefined);
            }}
          >
            <option value="average">Average</option>
            {slots.map((s) => (
              <option key={s} value={s}>
                {slotLabels[s]}
              </option>
            ))}
          </select>
        )}
      </header>
      <p>
        {active
          ? displayDate(active.date) + ' · ' + active.value?.toFixed(1)
          : series === 'average'
            ? 'Daily average'
            : slotLabels[series]}{' '}
        (mg/dL)
      </p>
      {!values.length ? (
        <p className="empty">No readings for this trend yet.</p>
      ) : (
        <>
          <svg
            viewBox="0 0 430 195"
            role="img"
            aria-label="Glucose trend. Values are available in the table below."
          >
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={i}>
                <text x="30" y={20 + i * 36} textAnchor="end">
                  {high - (i * (high - low)) / 4}
                </text>
                <path className="gridline" d={'M40 ' + (15 + i * 36) + 'H408'} />
              </g>
            ))}
            {data.map(({ date, value }, i) => {
              const previous = data[i - 1]?.value;
              return (
                <g key={date}>
                  {value !== null && (
                    <>
                      {previous != null && (
                        <line x1={x(i - 1)} y1={y(previous)} x2={x(i)} y2={y(value)} />
                      )}
                      <circle cx={x(i)} cy={y(value)} r={date === probe ? 6 : 4} />
                      <circle
                        className="hit"
                        cx={x(i)}
                        cy={y(value)}
                        r={Math.min(16, 195 / data.length)}
                        onMouseEnter={() => setProbe(date)}
                        onClick={() => setProbe(date)}
                      >
                        <title>
                          {displayDate(date)} · {value} mg/dL
                        </title>
                      </circle>
                    </>
                  )}
                  {i % Math.ceil(data.length / 7) === 0 && (
                    <text x={x(i)} y="185" textAnchor="middle">
                      {monthly
                        ? Number(date.slice(-2))
                        : new Date(date).toLocaleDateString('en-GB', {
                            weekday: 'short',
                            timeZone: 'UTC',
                          })}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <details>
            <summary>View trend values</summary>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>mg/dL</th>
                </tr>
              </thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d.date}>
                    <td>{displayDate(d.date)}</td>
                    <td>{d.value?.toFixed(1) ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}

import { Icon } from '../visuals.js';
import { Choice, slotOptions } from './Pickers.js';
import React, { useState } from 'react';
import { dailyTrend, slotLabels, slots, slotTrend, type Slot } from '@sweety/shared';
import { displayDate } from './client.js';

const shortLabels = {
  fasting: 'Fasting',
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
};
type Points = ReturnType<typeof dailyTrend>;
export function Trend({
  points,
  monthly = false,
  startOnDay = false,
}: {
  points: Points;
  monthly?: boolean;
  startOnDay?: boolean;
}) {
  const [dayOnly, setDayOnly] = useState(startOnDay);
  const [series, select] = useState<'all' | Slot>('all');
  const [probe, setProbe] = useState<string>();
  const days = dayOnly ? points.slice(-1) : points;
  const data = slotTrend(days, series);
  const single = days.length === 1 && series === 'all';
  const dense = data.length > 40;
  const values = data.flatMap((d) => (d.value === null ? [] : [d.value]));
  const low = Math.max(0, Math.floor((Math.min(...values) - 10) / 20) * 20);
  const high = Math.ceil((Math.max(...values) + 10) / 20) * 20;
  const width = 368 / Math.max(1, data.length);
  const x = (i: number) => 40 + width * (i + 0.5);
  const y = (v: number) => 30 + ((high - v) * 132) / (high - low);
  const active = data.find((d) => d.date + d.slot === probe);
  return (
    <section className="paper trend">
      <header>
        <h2>
          {single ? 'Glucose by time slot' : monthly ? 'Glucose trends' : 'Last 7 days'}
        </h2>
        {monthly ? (
          <Choice
            label="Trend series"
            value={series}
            options={[{ value: 'all', label: 'All readings' }, ...slotOptions]}
            onChange={(value) => {
              select(slots.find((s) => s === value) ?? 'all');
              setProbe(undefined);
            }}
          />
        ) : (
          points.length > 1 && (
            <div className="segments" role="group" aria-label="Trend range">
              {[true, false].map((day) => (
                <button
                  key={String(day)}
                  aria-pressed={dayOnly === day}
                  onClick={() => {
                    setDayOnly(day);
                    setProbe(undefined);
                  }}
                >
                  {day ? 'Day' : '7 days'}
                </button>
              ))}
            </div>
          )
        )}
      </header>
      <p className="trend-caption" aria-live="polite">
        {active
          ? `${displayDate(active.date)} · ${slotLabels[active.slot]} · ${active.value} mg/dL${active.edited ? ' (edited)' : ''}`
          : series !== 'all'
            ? slotLabels[series] + ' · mg/dL'
            : single
              ? displayDate(days[0]!.date) + ' · mg/dL'
              : 'Four slots per day · mg/dL'}
      </p>
      {!values.length ? (
        <p className="empty">No readings for this trend yet.</p>
      ) : (
        <>
          <svg
            viewBox={single ? '0 0 430 222' : '0 0 430 208'}
            role="img"
            aria-label="Glucose readings in slot order. Exact values are in the table below."
          >
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={i}>
                <text x="30" y={35 + i * 33} textAnchor="end">
                  {high - (i * (high - low)) / 4}
                </text>
                <path className="gridline" d={'M40 ' + (30 + i * 33) + 'H408'} />
              </g>
            ))}
            {!single &&
              days.map(({ date }, i) => {
                const step = 368 / days.length;
                return (
                  <g key={date}>
                    {series === 'all' && i > 0 && (
                      <path
                        className="day-divider"
                        d={'M' + (40 + i * step) + ' 24V168'}
                      />
                    )}
                    {i % Math.ceil(days.length / 7) === 0 && (
                      <text x={40 + (i + 0.5) * step} y="191" textAnchor="middle">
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
            {data.map(({ value, connect }, i) => {
              const previous = data[i - 1]?.value;
              if (!connect || previous == null || value === null) return null;
              return (
                <line
                  key={i}
                  style={{ strokeWidth: dense ? 1.35 : 2.7 }}
                  x1={x(i - 1)}
                  y1={y(previous)}
                  x2={x(i)}
                  y2={y(value)}
                />
              );
            })}
            {data.map(({ date, value, slot }, i) => {
              const key = date + slot;
              return (
                <g key={key}>
                  {single && (
                    <text textAnchor="middle" className="slot-axis" x={x(i)} y="191">
                      <tspan x={x(i)}>{slot === 'fasting' ? 'Morning' : 'After'}</tspan>
                      <tspan x={x(i)} dy="19">
                        {shortLabels[slot]}
                      </tspan>
                    </text>
                  )}
                  {value !== null ? (
                    <>
                      <circle
                        style={{ strokeWidth: dense ? 1 : 2.7 }}
                        cx={x(i)}
                        cy={y(value)}
                        r={key === probe ? 6 : single ? 5 : dense ? 1.2 : 3.4}
                      />
                      {single && (
                        <text
                          className="slot-value"
                          x={x(i)}
                          y={y(value) - 13}
                          textAnchor="middle"
                        >
                          {value}
                        </text>
                      )}
                      <rect
                        className="hit"
                        x={x(i) - width / 2}
                        y="0"
                        width={width}
                        height="174"
                        onMouseEnter={() => setProbe(key)}
                        onClick={() => setProbe(key)}
                      >
                        <title>{`${displayDate(date)} · ${slotLabels[slot]} · ${value} mg/dL`}</title>
                      </rect>
                    </>
                  ) : (
                    single && (
                      <text x={x(i)} y="102" textAnchor="middle">
                        —
                      </text>
                    )
                  )}
                </g>
              );
            })}
          </svg>
          <details>
            <summary>
              View trend values
              <Icon name="down" />
            </summary>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Slot</th>
                  <th>mg/dL</th>
                </tr>
              </thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d.date + d.slot}>
                    <td>{displayDate(d.date)}</td>
                    <td>
                      {slotLabels[d.slot]}
                      {d.edited && ' (edited)'}
                    </td>
                    <td>{d.value ?? '—'}</td>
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

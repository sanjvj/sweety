import React, { useState } from 'react';
import { periods, slotLabels, dailyTrend, type Report } from '@sweety/shared';
import { displayDate, displayTime } from './client.js';
import { Trend } from './Trend.js';

function ReportChart({ report }: { report: Report }) {
  if (report.period !== 'daily')
    return (
      <Trend monthly points={dailyTrend(report.start, report.end, report.readings)} />
    );
  return (
    <section>
      <h2>Glucose by time slot (mg/dL)</h2>
      {report.readings.map((entry) => (
        <div className="slot-bar" key={entry.id}>
          <span>{slotLabels[entry.slot]}</span>
          <svg viewBox="0 0 600 20" preserveAspectRatio="none" aria-hidden="true">
            <rect width={entry.value} height="20" rx="6" />
          </svg>
          <strong>{entry.value}</strong>
        </div>
      ))}
    </section>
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
      <div className="print-chart">
        <ReportChart report={r} />
      </div>
      <table className="print-log">
        <caption>Reading history</caption>
        <thead>
          <tr className="print-context">
            <th colSpan={notes ? 5 : 4}>
              {name} · {displayDate(r.start)}
              {r.start !== r.end && ' – ' + displayDate(r.end)}
            </th>
          </tr>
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
              <td>
                {slotLabels[entry.slot]}
                {entry.edited && (
                  <>
                    <br />
                    (edited)
                  </>
                )}
              </td>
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

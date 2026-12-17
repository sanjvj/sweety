import { PatientId } from '../PatientId.js';
import { Export } from './Export.js';
import { Analytics } from './Analytics.js';
import { Reminders } from './Reminders.js';
import type { CareNotice } from '@sweety/shared';
import { Inbox } from './Inbox.js';
import { Pagination } from './Pagination.js';
import { Care } from './Care.js';
import { DemoSettings } from '../Demo.js';
import { Appearance } from '../Appearance.js';
import { Choice, DatePicker, slotOptions } from './Pickers.js';
import React, { useEffect, useState } from 'react';
import {
  dailyTrend,
  dayView,
  historyGroups,
  listResult,
  periods,
  reportResult,
  shiftDay,
  slotLabels,
  slots,
  summaryResult,
  type Entry,
  type Period,
} from '@sweety/shared';
import { Brand, Icon } from '../visuals.js';
import { displayDate, displayTime, useResource } from './client.js';
import type { Draft } from './Editor.js';
import { ReadingFlow } from './ReadingFlow.js';
import { Trend } from './Trend.js';
import './journal.css';

type Edit = (draft: Draft) => void;
type PageProps = { version: number; retry: () => void; edit: Edit };
const pages = ['Summary', 'History', 'Reports', 'Care', 'Me'] as const;
type Page = (typeof pages)[number];
function Waiting({ error, retry }: { error: string | undefined; retry: () => void }) {
  return error ? (
    <div className="paper" role="alert">
      {error} <button onClick={retry}>Retry</button>
    </div>
  ) : (
    <section className="paper skeleton" role="status" aria-label="Loading readings" />
  );
}
function Row({ entry, edit }: { entry: Entry; edit: Edit | undefined }) {
  const Tag = edit ? 'button' : 'div';
  return (
    <Tag
      className="reading"
      onClick={
        edit ? () => edit({ date: entry.date, slot: entry.slot, entry }) : undefined
      }
    >
      <span className={entry.slot}>
        <Icon name={entry.slot} />
      </span>
      <span>
        {slotLabels[entry.slot]}
        {entry.edited && <small className="edited">(edited)</small>}
        {entry.time && <small>{displayTime(entry.time)}</small>}
        {entry.note && <small>{entry.note}</small>}
      </span>
      <b>
        {entry.value} <small>mg/dL</small>
      </b>
    </Tag>
  );
}
function History({ version, retry, edit, today }: PageProps & { today: string }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [slot, setSlot] = useState('');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState('');
  const { data, error } = useResource(
    '/readings?page=' + page + '&limit=20&' + filters,
    listResult,
    version,
  );
  useEffect(() => {
    if (data && !data.items.length && page > 1)
      setPage(Math.max(1, Math.ceil(data.total / data.limit)));
  }, [data, page]);
  return (
    <>
      <form
        className="filters paper"
        onSubmit={(e) => {
          e.preventDefault();
          const params = new URLSearchParams();
          new FormData(e.currentTarget).forEach((v, k) => {
            if (v) params.set(k, String(v));
          });
          setFilters(params.toString());
          setPage(1);
        }}
        onReset={() => {
          setFrom('');
          setTo('');
          setSlot('');
          setFilters('');
          setPage(1);
        }}
      >
        <div>
          From
          <DatePicker
            name="from"
            label="From"
            today={today}
            value={from}
            onChange={setFrom}
          />
        </div>
        <div>
          To
          <DatePicker name="to" label="To" today={today} value={to} onChange={setTo} />
        </div>
        <div>
          Time slot
          <Choice
            name="slot"
            label="Time slot"
            value={slot}
            options={[{ value: '', label: 'All slots' }, ...slotOptions]}
            onChange={setSlot}
          />
        </div>
        <button>Apply</button>
        <button type="reset">Clear</button>
      </form>
      {!data ? (
        <Waiting error={error} retry={retry} />
      ) : !data.total ? (
        <section className="paper">
          {filters
            ? 'No matching readings. Clear filters to see all dates.'
            : 'No readings yet. Add your first reading to get started.'}
        </section>
      ) : (
        <>
          {historyGroups(data.items).map(([date, entries]) => (
            <section className="paper" key={date}>
              <h2>{displayDate(date)}</h2>
              {entries.map((row) => (
                <Row key={row.id} entry={row} edit={edit} />
              ))}
            </section>
          ))}
          <Pagination page={page} limit={data.limit} total={data.total} go={setPage} />
        </>
      )}
    </>
  );
}
export function Reports({
  name,
  choose,
  version,
  retry,
  edit,
  date,
  endpoint = '/reports',
}: Omit<PageProps, 'edit'> & {
  date: string;
  name: string;
  choose: (day: string) => void;
  edit?: Edit;
  endpoint?: string;
}) {
  const [period, setPeriod] = useState<Period>('daily');
  const { data, error } = useResource(
    endpoint + '?date=' + date + '&period=' + period,
    reportResult,
    version,
  );
  return (
    <>
      <div className="segments">
        {reportQueryOptions.map((p) => (
          <button key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>
            {periods[p]}
          </button>
        ))}
      </div>
      {!data ? (
        <Waiting error={error} retry={retry} />
      ) : (
        <>
          {data.count > 0 && (
            <Export key={endpoint + period + date} report={data} name={name} />
          )}
          <p className="period">
            {displayDate(data.start)}
            {data.end !== data.start ? ' – ' + displayDate(data.end) : ''}
          </p>
          {!data.count ? (
            <section className="paper">
              <h2>No readings for this period</h2>
              <p>0 readings. Select another date.</p>
            </section>
          ) : (
            <>
              <dl className="paper stats">
                {Object.entries({
                  Average: data.average?.toFixed(1),
                  Highest: data.highest,
                  Lowest: data.lowest,
                  Readings: data.count,
                }).map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      {value} {label !== 'Readings' && <small>mg/dL</small>}
                    </dd>
                  </div>
                ))}
              </dl>
              <Trend
                key={period + date}
                points={dailyTrend(data.start, data.end, data.readings)}
                monthly={period !== 'daily'}
              />
              {period === 'daily' && (
                <section className="paper">
                  <h2>Daily readings</h2>
                  {data.readings.map((row) => (
                    <Row key={row.id} entry={row} edit={edit} />
                  ))}
                </section>
              )}
            </>
          )}
          <Analytics
            report={data}
            anchor={date}
            choose={(day) => {
              setPeriod('daily');
              choose(day);
              window.scrollTo(0, 0);
            }}
          />
        </>
      )}
    </>
  );
}
const reportQueryOptions: Period[] = ['daily', 'mtd', 'previous'];
function Summary({
  summary,
  edit,
  today,
}: {
  summary: ReturnType<typeof summaryResult.parse>;
  edit: Edit;
  today: boolean;
}) {
  const { rows, latest, trend, comparison } = dayView(summary);
  return (
    <div className="summary-layout">
      <section className="paper latest">
        <header>
          <h2>
            <Icon name="drop" />
            Glucose
          </h2>
          {latest?.time && <span>{displayTime(latest.time)}</span>}
        </header>
        {latest ? (
          <>
            <div className="metric">
              {latest.value} <small>mg/dL</small>
            </div>
            <p>
              {slotLabels[latest.slot]}
              {latest.edited && ' (edited)'}
            </p>
            {comparison && (
              <p>
                {comparison.delta === 0
                  ? 'Same value as'
                  : Math.abs(comparison.delta) +
                    ' mg/dL ' +
                    (comparison.delta > 0 ? 'higher' : 'lower') +
                    ' than'}{' '}
                the same slot on {displayDate(comparison.date)}
              </p>
            )}
          </>
        ) : (
          <>
            <h2 className="empty">No readings yet</h2>
            <p>Choose a slot to record your first value.</p>
          </>
        )}
      </section>
      <section className="paper streak">
        <h2>{summary.streak ? summary.streak + '-day streak' : 'Daily progress'}</h2>
        <p>{rows.length} of 4 readings recorded</p>
      </section>
      <section className="paper daily">
        <header>
          <h2>{today ? 'Today’s readings' : 'Daily readings'}</h2>
          <span>{rows.length} of 4</span>
        </header>
        {slots.map((slot) => {
          const row = rows.find((r) => r.slot === slot);
          return row ? (
            <Row key={slot} edit={edit} entry={row} />
          ) : (
            <button
              className="reading"
              key={slot}
              onClick={() => edit({ date: summary.date, slot })}
            >
              <span className={slot}>
                <Icon name={slot} />
              </span>
              <span>{slotLabels[slot]}</span>
              <span>+ Add</span>
            </button>
          );
        })}
      </section>
      <Trend key={summary.date} points={trend} startOnDay />
      <section className="paper glucose-guide">
        <h2>General glucose ranges</h2>
        <dl>
          <div>
            <dt>Before a meal</dt>
            <dd>80–130 mg/dL</dd>
          </div>
          <div>
            <dt>Two hours after the start of a meal</dt>
            <dd>Below 180 mg/dL</dd>
          </div>
          <div>
            <dt>Low blood sugar</dt>
            <dd>Below 70 mg/dL</dd>
          </div>
        </dl>
        <p>
          <strong>Your targets may be different.</strong> Age, health conditions,
          medications and other factors can affect your targets. Ask your doctor which
          targets apply to you.
        </p>
        <p>
          Meal slots don’t establish elapsed time. Sweety tracks readings and does not
          provide medical advice or emergency monitoring.
        </p>
        <a
          href="https://www.cdc.gov/diabetes/treatment/index.html"
          target="_blank"
          rel="noreferrer"
        >
          CDC guidance on blood sugar
        </a>
      </section>
    </div>
  );
}
export function Journal({
  replay,
  demo,
  name,
  code,
  logout,
  feedback,
  busy,
}: {
  name: string;
  demo: boolean;
  code: string;
  logout: () => void;
  replay: () => void;
  feedback: React.ReactNode;
  busy: boolean;
}) {
  const [page, navigate] = useState<Page>('Summary');
  const [target, setTarget] = useState<CareNotice>();
  const [date, setDate] = useState('');
  const [draft, edit] = useState<Draft | 'full'>();
  const [version, refresh] = useState(0);
  const [notice, notify] = useState('');
  const retry = () => refresh((n) => n + 1);
  const { data, error } = useResource(
    '/readings/summary' + (date ? '?date=' + date : ''),
    summaryResult,
    version,
  );
  const props = { edit, version, retry };
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => notify(''), 3500);
    return () => clearTimeout(t);
  }, [notice, version]);
  const selected = data?.date;
  const today = data?.today;
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
  const add = () => {
    if (!data) return;
    const { free } = dayView(data);
    edit(free ? { date: data.date, slot: free } : 'full');
  };
  return (
    <div className="journal">
      <aside>
        <Brand />
        <nav aria-label="Journal">
          {pages.map((p) => (
            <button
              key={p}
              aria-current={page === p ? 'page' : undefined}
              onClick={() => {
                setTarget(undefined);
                navigate(p);
              }}
            >
              <Icon name={p === 'Me' ? 'person' : p === 'Care' ? 'doctor' : p} />
              {p}
            </button>
          ))}
        </nav>
        <button className="logout" disabled={busy} onClick={logout}>
          Sign out
        </button>
      </aside>
      <main>
        <header className="titlebar">
          <div>
            <p>{selected ? displayDate(selected) : 'Sweety'}</p>
            <h1>
              {page === 'History'
                ? 'Reading history'
                : page === 'Me'
                  ? 'Account'
                  : page === 'Care'
                    ? 'Care team'
                    : page}
            </h1>
          </div>
          <div className="tools">
            <Inbox
              open={(item) => {
                if (item.kind === 'reminder') {
                  setDate(item.date);
                  navigate('Summary');
                  return;
                }
                setTarget(item);
                navigate('Care');
              }}
            />
            <Appearance />
            <button
              className="avatar"
              aria-label="My account"
              onClick={() => navigate('Me')}
            >
              {initials}
            </button>
            {page !== 'Me' && page !== 'Care' && (
              <button
                className="add"
                aria-label="Add reading"
                disabled={!data}
                onClick={add}
              >
                <Icon name="add" />
                <span>Add reading</span>
              </button>
            )}
          </div>
        </header>
        {feedback}
        {demo && (
          <p className="demo-banner">Shared patient demo · Use fictional data only</p>
        )}
        {page === 'Care' ? (
          <Care key={target?.id} target={target} code={code} />
        ) : page === 'Me' ? (
          <section className="paper">
            <h2>{name}</h2>
            <PatientId code={code} />
            <button onClick={replay}>Replay welcome tour</button>
            <Appearance settings />
            <Reminders />
            {demo && <DemoSettings refresh={retry} />}
            <button onClick={logout} disabled={busy}>
              Sign out
            </button>
          </section>
        ) : (
          <>
            {error && date && <button onClick={() => setDate('')}>Today</button>}
            {selected && today && page !== 'History' && (
              <div className="datebar">
                <button
                  aria-label="Previous day"
                  disabled={selected === '0001-01-01'}
                  onClick={() => setDate(shiftDay(selected, -1))}
                >
                  ‹
                </button>
                <DatePicker
                  label="Selected date"
                  today={today}
                  value={selected}
                  onChange={setDate}
                />
                <button
                  aria-label="Next day"
                  disabled={selected >= today}
                  onClick={() => setDate(shiftDay(selected, 1))}
                >
                  ›
                </button>
                {selected !== today && <button onClick={() => setDate('')}>Today</button>}
              </div>
            )}
            {!data ? (
              <Waiting error={error} retry={retry} />
            ) : page === 'Summary' ? (
              <Summary summary={data} today={selected === today} edit={edit} />
            ) : page === 'History' ? (
              <History {...props} today={data.today} />
            ) : (
              <Reports name={name} choose={setDate} {...props} date={data.date} />
            )}
          </>
        )}
        {draft && data && (
          <ReadingFlow
            summary={data}
            draft={draft}
            close={() => edit(undefined)}
            done={(day, message) => {
              if (page === 'Summary') setDate(day);
              edit(undefined);
              notify(message);
              retry();
            }}
          />
        )}
        {notice && (
          <div className="toast" role="status">
            {notice}
          </div>
        )}
      </main>
    </div>
  );
}

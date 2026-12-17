import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { clockChoice, calendarMonth, slots, slotLabels } from '@sweety/shared';
import { Icon } from '../visuals.js';
import { displayDate, displayTime } from './client.js';
import './pickers.css';

export const slotOptions = slots.map((value) => ({ value, label: slotLabels[value] }));
type Field = {
  label: string;
  value: string;
  onChange: (next: string) => void;
  name?: string;
};
function Picker({
  label,
  value,
  name,
  text,
  icon,
  children,
}: Omit<Field, 'onChange'> & {
  text: string;
  icon: 'calendar' | 'down' | 'History';
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (open) panel.current?.showModal();
  }, [open]);
  const close = () => panel.current?.close();
  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        className="picker-trigger"
        aria-label={label + ', ' + text}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {text}
        <Icon name={icon} />
      </button>
      {open && (
        <dialog
          onCancel={(e) => e.stopPropagation()}
          className="picker"
          ref={panel}
          aria-label={label}
          onClose={() => setOpen(false)}
          onClick={(e) => {
            if (e.target === panel.current) close();
          }}
        >
          <div className="picker-body">
            <header>
              <h2>{label}</h2>
              <button type="button" onClick={close}>
                Cancel
              </button>
            </header>
            {children(close)}
          </div>
        </dialog>
      )}
    </>
  );
}
export function Choice({
  options,
  ...field
}: Field & { options: readonly { value: string; label: string }[] }) {
  return (
    <Picker
      {...field}
      icon="down"
      text={options.find((o) => o.value === field.value)?.label ?? field.label}
    >
      {(close) => (
        <div
          className="choices"
          onKeyDown={(e) => {
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
            e.preventDefault();
            const items = Array.from(e.currentTarget.querySelectorAll('button'));
            items[
              (items.findIndex((b) => b === document.activeElement) +
                (e.key === 'ArrowDown' ? 1 : -1) +
                items.length) %
                items.length
            ]?.focus();
          }}
        >
          {options.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={field.value === value}
              autoFocus={field.value === value}
              onClick={() => {
                close();
                field.onChange(value);
              }}
            >
              {label}
              {field.value === value && <Icon name="check" />}
            </button>
          ))}
        </div>
      )}
    </Picker>
  );
}
export function DatePicker({ today, ...field }: Field & { today: string }) {
  return (
    <Picker
      {...field}
      text={field.value ? displayDate(field.value) : 'Choose date'}
      icon="calendar"
    >
      {(close) => (
        <Calendar
          today={today}
          selected={field.value}
          choose={(date) => {
            close();
            field.onChange(date);
          }}
        />
      )}
    </Picker>
  );
}
function Calendar({
  today,
  selected,
  choose,
}: {
  today: string;
  selected: string;
  choose: (date: string) => void;
}) {
  const [anchor, setAnchor] = useState(selected || today);
  const { first, leading, days } = calendarMonth(anchor);
  const currentDay = days.includes(anchor) && anchor <= today ? anchor : first;
  const month = new Date(first).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return (
    <>
      <header className="month">
        <button
          type="button"
          disabled={first === '0001-01-01'}
          aria-label="Previous month"
          onClick={() => setAnchor(calendarMonth(first, -1).first)}
        >
          ‹
        </button>
        <strong aria-live="polite">{month}</strong>
        <button
          type="button"
          disabled={first.slice(0, 7) >= today.slice(0, 7)}
          aria-label="Next month"
          onClick={() => setAnchor(calendarMonth(first, 1).first)}
        >
          ›
        </button>
      </header>
      <div className="calendar">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((day) => (
          <small key={day}>{day}</small>
        ))}
        {days.map((date, i) => (
          <button
            key={date}
            type="button"
            style={i === 0 ? { gridColumnStart: leading + 1 } : undefined}
            tabIndex={date === currentDay ? 0 : -1}
            onKeyDown={(event) => {
              const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[
                event.key
              ];
              if (!offset) return;
              event.preventDefault();
              const next = days[i + offset];
              if (!next || next > today) return;
              setAnchor(next);
              event.currentTarget.parentElement
                ?.querySelectorAll('button')
                [i + offset]?.focus();
            }}
            aria-label={displayDate(date)}
            aria-current={date === today ? 'date' : undefined}
            aria-pressed={date === selected}
            disabled={date > today}
            onClick={() => choose(date)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <footer>
        <button type="button" onClick={() => choose(today)}>
          Today
        </button>
      </footer>
    </>
  );
}
export function TimePicker({
  required = false,
  limit = '23:59',
  ...field
}: Field & { required?: boolean; limit?: string }) {
  return (
    <Picker
      {...field}
      text={field.value ? displayTime(field.value) : 'Add time'}
      icon="History"
    >
      {(close) => (
        <Clock
          limit={limit}
          required={required}
          value={field.value}
          save={(v) => {
            close();
            field.onChange(v);
          }}
        />
      )}
    </Picker>
  );
}
function Clock({
  limit,
  required,
  value,
  save,
}: {
  limit: string;
  required: boolean;
  value: string;
  save: (v: string) => void;
}) {
  const initial =
    value || (limit === '23:59' ? new Date().toTimeString().slice(0, 5) : limit);
  const [time, setTime] = useState(initial > limit ? limit : initial);
  const [hour, minute] = time.split(':');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current
      ?.querySelectorAll('[aria-pressed=true]')
      .forEach((b) => b.scrollIntoView?.({ block: 'center' }));
  }, []);
  return (
    <>
      <div className="clock" ref={ref}>
        {(['Hour', 'Minute'] as const).map((label, index) => (
          <div key={label} role="group" aria-label={label}>
            <small>{label}</small>
            <div>
              {Array.from({ length: index ? 60 : 24 }, (_, i) => {
                const part = String(i).padStart(2, '0');
                const choice = clockChoice(time, part, label, limit);
                return (
                  <button
                    type="button"
                    key={part}
                    disabled={choice === null}
                    tabIndex={part === (index ? minute : hour) ? 0 : -1}
                    onKeyDown={(event) => {
                      const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
                      if (!step) return;
                      event.preventDefault();
                      const options =
                        event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                          'button:enabled',
                        );
                      if (!options) return;
                      const next = options[(i + step + options.length) % options.length];
                      next?.focus();
                      next?.click();
                    }}
                    aria-label={label + ' ' + part}
                    aria-pressed={part === (index ? minute : hour)}
                    onClick={() => {
                      if (choice) setTime(choice);
                    }}
                  >
                    {part}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <footer>
        {!required && (
          <button type="button" onClick={() => save('')}>
            Clear
          </button>
        )}
        <button className="set-time" type="button" onClick={() => save(time)}>
          Set {time}
        </button>
      </footer>
    </>
  );
}

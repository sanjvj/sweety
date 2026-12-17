import React, { useEffect, useRef, useState } from 'react';
import { inbox, groupNotices, notificationTitles, type Notice } from '@sweety/shared';
import { Icon } from '../visuals.js';
import { displayDate, journalRequest, problem, useResource } from './client.js';
import './inbox.css';

export function Inbox({ open }: { open: (item: Notice) => void }) {
  const panel = useRef<HTMLDialogElement>(null);
  const [version, setVersion] = useState(0);
  const [marking, setMarking] = useState('');
  const [failure, setFailure] = useState('');
  const refresh = () => setVersion((n) => n + 1);
  const { data, error } = useResource('/care/notifications', inbox, version);
  useEffect(() => {
    const timer = setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    window.addEventListener('sweety:care', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('sweety:care', refresh);
    };
  }, []);
  const rows = (data ?? []).map((item) => ({
    ...item,
    read: item.read || marking === 'all' || marking === item.id,
  }));
  const unread = rows.filter((item) => !item.read).length;
  async function mark(id: string, visit?: Notice) {
    setMarking(id);
    setFailure('');
    try {
      await journalRequest(
        '/care/notifications',
        'POST',
        id === 'all' ? { all: true } : { id },
      );
      refresh();
      if (visit) show(visit);
    } catch (e) {
      setFailure(problem(e));
    } finally {
      setMarking('');
    }
  }
  function show(item: Notice) {
    panel.current?.close();
    open(item);
  }
  return (
    <>
      <button
        className="bell"
        aria-label={'Notifications, ' + unread + ' unread'}
        onClick={() => {
          refresh();
          panel.current?.showModal();
        }}
      >
        <Icon name="bell" />
        {unread > 0 && <b>{unread > 99 ? '99+' : unread}</b>}
      </button>
      <dialog className="inbox" ref={panel} aria-label="Notifications">
        <header>
          <h2>Notifications</h2>
          <button onClick={() => panel.current?.close()}>Done</button>
        </header>
        {failure && (
          <p className="danger" role="alert">
            {failure} Try again.
          </p>
        )}
        {error ? (
          <p role="alert">
            {error} <button onClick={refresh}>Retry</button>
          </p>
        ) : !data ? (
          <div className="skeleton" role="status" aria-label="Loading notifications" />
        ) : !rows.length ? (
          <p>You’re all caught up.</p>
        ) : (
          <>
            <header>
              <p aria-live="polite">
                {unread ? unread + ' unread' : 'You’re all caught up.'}
              </p>
              <button disabled={!unread || !!marking} onClick={() => void mark('all')}>
                Mark all as read
              </button>
            </header>
            {groupNotices(rows, Intl.DateTimeFormat().resolvedOptions().timeZone).map(
              ([date, items]) => (
                <section key={date}>
                  <h3>{date}</h3>
                  {items.map((item) => (
                    <article key={item.id} className={item.read ? '' : 'unread'}>
                      <button
                        className="message"
                        disabled={!!marking}
                        onClick={() =>
                          item.read ? show(item) : void mark(item.id, item)
                        }
                      >
                        {item.kind === 'reminder' ? (
                          <>
                            <strong>Daily check-in</strong>
                            <span>
                              Your log for {displayDate(item.date)} was incomplete at
                              reminder time.
                            </span>
                            <small>View readings ›</small>
                          </>
                        ) : (
                          <>
                            {' '}
                            <strong>{notificationTitles[item.kind]}</strong>
                            <span>
                              {item.name}
                              {item.current && item.kind === 'pending'
                                ? item.temporary
                                  ? ' · 24 hours from approval'
                                  : ' · Until revoked'
                                : ''}
                            </span>
                            <small>
                              {item.current && item.kind === 'pending'
                                ? 'Review request ›'
                                : 'View current access ›'}
                            </small>
                          </>
                        )}{' '}
                      </button>
                      <footer>
                        <time dateTime={item.at}>
                          {new Date(item.at).toLocaleTimeString(undefined, {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </time>
                        {!item.read && (
                          <button disabled={!!marking} onClick={() => void mark(item.id)}>
                            Mark as read
                          </button>
                        )}
                      </footer>
                    </article>
                  ))}
                </section>
              ),
            )}
          </>
        )}
      </dialog>
    </>
  );
}

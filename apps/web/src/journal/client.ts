import { useEffect, useState } from 'react';
import { authError, entrySchema } from '@sweety/shared';

export async function journalRequest(path: string, method = 'GET', body?: object) {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : null,
    cache: 'no-store',
  });
  if (res.status === 401) window.dispatchEvent(new Event('sweety:expired'));
  if (res.status === 204) return null;
  const raw: unknown = await res.json();
  if (!res.ok) throw new Error(authError.parse(raw).message);
  return raw;
}
export async function saveEntry(id: string | undefined, data: object) {
  return entrySchema.parse(
    await journalRequest(
      id ? '/readings/' + id : '/readings',
      id ? 'PATCH' : 'POST',
      data,
    ),
  );
}
export function problem(error: unknown) {
  return error instanceof Error && error.name === 'Error'
    ? error.message
    : 'Could not reach Sweety. Please try again.';
}
export function useResource<T>(
  url: string,
  schema: { parse: (data: unknown) => T },
  version: number,
) {
  const key = url + '#' + version;
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    let active = true;
    journalRequest(url)
      .then((raw) => schema.parse(raw))
      .then((data) => {
        if (active) setResult({ key, data });
      })
      .catch((error) => {
        if (active) setResult({ key, error: problem(error) });
      });
    return () => {
      active = false;
    };
  }, [url, key, schema]);
  return result?.key === key || (result?.data && result.key.startsWith(url + '#'))
    ? result
    : { data: undefined, error: undefined };
}
export const displayDate = (date: string) =>
  new Date(date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
export const displayTime = (time: string) =>
  new Date('1970-01-01T' + time + 'Z').toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  });

import { useEffect, useState } from 'react';
import { authError, entrySchema } from '@sweety/shared';

export async function journalRequest(path: string, method = 'GET', body?: object) {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : null,
    cache: 'no-store',
    signal: AbortSignal.timeout(method === 'GET' ? 12000 : 20000),
  });
  if (res.status === 401) window.dispatchEvent(new Event('sweety:expired'));
  return readResponse(res);
}
export async function readResponse(res: Response): Promise<unknown> {
  if (res.status === 204) return null;
  const raw: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    const details = authError.safeParse(raw);
    if (details.success && res.status < 500) throw new Error(details.data.message);
    if (res.status === 404)
      throw new Error('This item is no longer available. Refresh the page.');
    if (res.status === 429)
      throw new Error('Too many requests. Wait a moment and try again.');
    throw new Error('Sweety is temporarily unavailable. Try again in a moment.');
  }
  if (raw === undefined)
    throw new Error('Sweety returned an unexpected response. Refresh and try again.');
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
  if (
    (error instanceof DOMException || error instanceof Error) &&
    error.name === 'TimeoutError'
  )
    return 'The request timed out. Check your connection and refresh before retrying.';
  if (error instanceof Error && error.name === 'ZodError')
    return 'Sweety returned incomplete data. Refresh and try again.';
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

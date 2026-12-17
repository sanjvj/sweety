import type express from 'express';

// Browser writes must come from Sweety. Non-browser clients can omit browser headers.
// https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
export const protectRequests: express.RequestHandler = (req, res, next) => {
  res.set({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const site = req.get('sec-fetch-site');
  const origin = req.get('origin');
  const host = req.get('host');
  const expected =
    process.env.APP_ORIGIN ||
    (process.env.NODE_ENV === 'production' ? 'https' : req.protocol) + '://' + host;
  if ((site && site !== 'same-origin') || (origin !== undefined && origin !== expected)) {
    res.status(403).json({ message: 'Open Sweety directly to make changes.' });
    return;
  }
  next();
};

// Fixed windows are local to this process. Keep separate budgets for recovery and sign-in.
export function throttle(limit: number): express.RequestHandler {
  const windowMs = 15 * 60_000;
  const attempts = new Map<string, { count: number; until: number }>();
  return (req, res, next) => {
    if (req.method !== 'POST') return next();
    const now = Date.now();
    const key = req.ip ?? 'unknown';
    const bucket = attempts.get(key);
    if (bucket && bucket.until > now) {
      if (++bucket.count > limit) {
        res.set('Retry-After', String(Math.ceil((bucket.until - now) / 1000)));
        res.status(429).json({ message: 'Too many attempts. Try again in 15 minutes.' });
        return;
      }
    } else {
      // Entries expire in insertion order, so cleanup visits only expired buckets.
      for (const [ip, item] of attempts) {
        if (item.until > now) break;
        attempts.delete(ip);
      }
      attempts.set(key, { count: 1, until: now + windowMs });
    }
    next();
  };
}

// Keep user input, URLs, cookies, SQL and exception messages out of hosted logs.
export function failureContext(method: string, path: string, error: unknown) {
  const area = /^\/(auth|care|readings|reports)(?:\/|$)/.exec(path)?.[1] ?? 'other';
  const category =
    error instanceof TypeError
      ? 'TypeError'
      : error instanceof RangeError
        ? 'RangeError'
        : 'UnexpectedError';
  const source =
    error instanceof Error
      ? error.stack
          ?.split('\n')
          .slice(1)
          .map(
            (line) =>
              line.match(/\/apps\/api\/(?:dist|src)\/([\w-]+\.[jt]s:\d+:\d+)\)?$/)?.[1],
          )
          .find(Boolean)
      : undefined;
  return { event: 'request_failed', method, area, category, source };
}

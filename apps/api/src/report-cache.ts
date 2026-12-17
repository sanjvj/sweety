import { createHash } from 'node:crypto';
import { Redis } from 'ioredis';
import { portSchema, reportResult, type Period, type Report } from '@sweety/shared';

// https://github.com/redis/ioredis#auto-reconnect
export function connectReportCache() {
  const redis = new Redis({
    host: '127.0.0.1',
    port: portSchema.parse(process.env.REDIS_PORT ?? 56379),
    enableOfflineQueue: false,
    maxRetriesPerRequest: 0,
    connectTimeout: 500,
    commandTimeout: 100,
    retryStrategy: (attempt) => Math.min(attempt * 500, 30000),
  });
  let offline = false;
  redis.on('error', () => {
    if (!offline) console.warn('Report cache unavailable. Using PostgreSQL.');
    offline = true;
  });
  redis.on('ready', () => {
    offline = false;
  });
  return redis;
}
export type ReportCache = Pick<Redis, 'get' | 'setex'>;
type Scope = {
  patientId: string;
  revision: number;
  demo: boolean;
  timezone: string;
  today: string;
  date: string;
  period: Period;
};
export function reportKey(scope: Scope) {
  const hash = createHash('sha256')
    .update(
      JSON.stringify([
        process.env.NODE_ENV ?? 'development',
        scope.demo,
        scope.patientId,
        scope.revision,
        scope.timezone,
        scope.today,
        scope.date,
        scope.period,
      ]),
    )
    .digest('hex');
  return 'sweety:reports:v1:' + hash;
}
export async function cachedReport(
  cache: ReportCache | undefined,
  scope: Scope,
  load: () => Promise<Report>,
): Promise<Report> {
  if (!cache) return load();
  const key = reportKey(scope);
  let encoded;
  try {
    encoded = await cache.get(key);
  } catch {
    return load();
  }
  if (encoded) {
    try {
      const parsed = reportResult.safeParse(JSON.parse(encoded));
      if (parsed.success && parsed.data.period === scope.period) return parsed.data;
    } catch {
      /* Replace malformed JSON with a fresh report. */
    }
  }
  const report = await load();
  // https://redis.io/docs/latest/commands/setex/
  try {
    await cache.setex(key, 300, JSON.stringify(report));
  } catch {
    /* The database result remains valid. */
  }
  return report;
}

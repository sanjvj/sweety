import { expect, it } from 'vitest';
import { redisConnectionSchema } from '../src/index.js';
it('defaults to the local Redis port and accepts Compose service DNS', () => {
  expect(redisConnectionSchema.parse({})).toEqual({ host: '127.0.0.1', port: 56379 });
  expect(
    redisConnectionSchema.parse({ REDIS_HOST: 'redis', REDIS_PORT: '6379' }),
  ).toEqual({ host: 'redis', port: 6379 });
});
it('rejects a blank host or invalid Redis port', () => {
  for (const input of [
    { REDIS_HOST: '  ' },
    { REDIS_PORT: '0' },
    { REDIS_PORT: '65536' },
  ]) {
    expect(redisConnectionSchema.safeParse(input).success).toBe(false);
  }
});

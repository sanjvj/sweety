import { z } from 'zod';
import { portSchema } from './reading.js';
export const redisConnectionSchema = z
  .object({
    REDIS_HOST: z.string().trim().min(1).default('127.0.0.1'),
    REDIS_PORT: portSchema.default(56379),
  })
  .transform(({ REDIS_HOST, REDIS_PORT }) => ({ host: REDIS_HOST, port: REDIS_PORT }));

import { Queue, Worker } from 'bullmq';
import { PrismaClient } from '@sweety/database';
import { writeFile } from 'node:fs/promises';
import { redisConnectionSchema } from '@sweety/shared';
import { scan, deliver } from './reminders.js';

// https://docs.bullmq.io/guide/connections
const connection = redisConnectionSchema.parse(process.env);
const db = new PrismaClient();
const queue = new Queue('sweety-reminders', {
  connection: { ...connection, maxRetriesPerRequest: 1 },
});
const worker = new Worker(
  queue.name,
  async (job) => {
    const sent = await deliver(db, job.data);
    console.info(sent ? 'Daily reminder delivered' : 'Daily reminder skipped');
  },
  { connection },
);
worker.on('error', () => console.error('Reminder worker connection unavailable'));
queue.on('error', () => console.error('Reminder queue connection unavailable'));
worker.on('failed', () => console.error('Reminder delivery failed'));
let stopping = false;
let timer: ReturnType<typeof setTimeout>;
async function tick() {
  try {
    await scan(db, async (patientId, date) => {
      // https://docs.bullmq.io/guide/jobs/job-ids
      await queue.add(
        'daily',
        { patientId, date },
        {
          jobId: patientId + '-' + date,
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
    });
    if (process.env.WORKER_HEALTHCHECK === '1') {
      await queue.getWaitingCount();
      await writeFile('/tmp/sweety-worker-ready', 'ready');
    }
  } catch {
    console.error('Reminder scan failed. Retrying next minute.');
  }
  if (!stopping) timer = setTimeout(() => void tick(), 60000);
}
async function stop() {
  if (stopping) return;
  stopping = true;
  clearTimeout(timer);
  await worker.close();
  await queue.close();
  await db.$disconnect();
}
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
void tick();

import { connectReportCache } from './report-cache.js';
import { care } from './care.js';
import { PrismaClient } from '@sweety/database';
import { auth } from './auth.js';
// https://expressjs.com/en/guide/routing.html
import express from 'express';
import { healthSchema, portSchema } from '@sweety/shared';
import { journal } from './journal.js';
const app = express();
const db = new PrismaClient();
const cache = connectReportCache();
app.disable('x-powered-by');
app.get('/health', (_req, res) => {
  res.json(healthSchema.parse({ status: 'ok' }));
});
app.use(express.json({ limit: '8kb' }));
app.use('/auth', auth(db));
app.use('/care', care(db, cache));
app.use(journal(db, cache));
const handleError: express.ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  void _next;
  res
    .status(err instanceof SyntaxError ? 400 : 500)
    .json({ message: 'Request failed. Try again.' });
};
app.use(handleError);
app.listen(portSchema.parse(process.env.PORT));

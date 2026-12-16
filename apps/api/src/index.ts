import { PrismaClient } from '@sweety/database';
import { auth } from './auth.js';
// https://expressjs.com/en/guide/routing.html
import express from 'express';
import { healthSchema, portSchema } from '@sweety/shared';
const app = express();
app.disable('x-powered-by');
app.get('/health', (_req, res) => {
  res.json(healthSchema.parse({ status: 'ok' }));
});
app.use('/auth', express.json({ limit: '8kb' }), auth(new PrismaClient()));
const handleError: express.ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  void _next;
  res
    .status(err instanceof SyntaxError ? 400 : 500)
    .json({ message: 'Request failed. Try again.' });
};
app.use(handleError);
app.listen(portSchema.parse(process.env.PORT));

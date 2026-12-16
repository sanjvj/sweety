// https://expressjs.com/en/guide/routing.html
import express from 'express';
import { healthSchema, portSchema } from '@sweety/shared';
const app = express();
app.disable('x-powered-by');
app.get('/health', (_req, res) => {
  res.json(healthSchema.parse({ status: 'ok' }));
});
app.listen(portSchema.parse(process.env.PORT));

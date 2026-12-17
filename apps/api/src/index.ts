import { hostedDemos, restoreDemos } from './demo.js';
import { web } from './web.js';
import { failureContext, protectRequests } from './security.js';
import { connectReportCache } from './report-cache.js';
import { care } from './care.js';
import { PrismaClient } from '@sweety/database';
import { auth } from './auth.js';
// https://expressjs.com/en/guide/routing.html
import express from 'express';
import { healthSchema, portSchema, releaseSchema } from '@sweety/shared';
import { journal } from './journal.js';
const app = express();
const db = new PrismaClient();
const cache = connectReportCache();
app.disable('x-powered-by');
// Enable only when the private API sits directly behind the header-overwriting proxy.
if (process.env.TRUST_SINGLE_PROXY === '1') app.set('trust proxy', 1);
app.use(protectRequests);
if (process.env.SERVE_WEB === '1') app.use(web());
app.get('/health', (_req, res) => {
  res.json(healthSchema.parse({ status: 'ok' }));
});
if (process.env.RELEASE_SHA) {
  const release = releaseSchema.parse({ commit: process.env.RELEASE_SHA });
  app.get('/release', (_req, res) => {
    res.json(release);
  });
}
app.use(express.json({ limit: '8kb' }));
app.use('/auth', auth(db));
app.use('/care', care(db, cache));
app.use(journal(db, cache));
app.use((_req, res) => {
  res.status(404).json({ message: 'Endpoint not found.' });
});
const handleError: express.ErrorRequestHandler = (err: unknown, req, res, _next) => {
  void _next;
  if (err && typeof err === 'object' && 'status' in err && err.status === 413) {
    res
      .status(413)
      .json({ message: 'Request too large. Shorten your input and try again.' });
    return;
  }
  if (err instanceof SyntaxError) {
    res.status(400).json({ message: 'Invalid JSON request.' });
    return;
  }
  console.error(failureContext(req.method, req.path, err));
  res.status(500).json({ message: 'Request failed. Try again.' });
};
app.use(handleError);
app.listen(portSchema.parse(process.env.PORT));

if (hostedDemos()) {
  const refresh = () =>
    restoreDemos(db).catch(() => {
      console.error('Demo refresh failed. Retrying in five minutes.');
    });
  void refresh();
  setInterval(refresh, 5 * 60_000).unref();
}

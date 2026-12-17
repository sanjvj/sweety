import express from 'express';
import { accessSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// https://expressjs.com/en/starter/static-files.html
export function web(): express.Router {
  const root = fileURLToPath(new URL('../../web/dist/', import.meta.url));
  for (const file of ['index.html', '404.html', 'appearance.js']) accessSync(root + file);
  const router = express.Router();
  router.use((_req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      'X-Frame-Options': 'DENY',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    next();
  });
  router.use(express.static(root, { redirect: false, dotfiles: 'ignore' }));
  router.use((req, res, next) => {
    if (req.method === 'GET' && req.get('accept')?.includes('text/html')) {
      res.status(404).sendFile('404.html', { root });
      return;
    }
    next();
  });
  return router;
}

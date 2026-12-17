import { readFile, copyFile } from 'node:fs/promises';
// https://tailwindcss.com/docs/installation/using-vite
import tailwindcss from '@tailwindcss/vite';
export default {
  plugins: [
    tailwindcss(),
    {
      name: 'sweety-404',
      configureServer(server) {
        missingPage(server, false);
      },
      configurePreviewServer(server) {
        missingPage(server, true);
      },
      async writeBundle({ dir }) {
        await copyFile(dir + '/index.html', dir + '/404.html');
      },
    },
  ],
  server: {
    proxy: {
      '/care': { target: 'http://127.0.0.1:3000', changeOrigin: false },
      '/readings': { target: 'http://127.0.0.1:3000', changeOrigin: false },
      '/reports': { target: 'http://127.0.0.1:3000', changeOrigin: false },
      '/auth': { target: 'http://127.0.0.1:3000', changeOrigin: false },
    },
  },
};

// Only document navigations use the branded HTML page. API calls still use the proxy.
// https://vite.dev/guide/api-plugin.html#configureserver
function missingPage(server, preview) {
  server.middlewares.use(async (req, res, next) => {
    const path = req.url?.split('?')[0];
    if (
      req.method !== 'GET' ||
      !req.headers.accept?.includes('text/html') ||
      path === '/' ||
      path === '/index.html'
    )
      return next();
    try {
      const file = preview ? './dist/404.html' : './index.html';
      const source = await readFile(new URL(file, import.meta.url), 'utf8');
      const html = preview
        ? source
        : await server.transformIndexHtml('/index.html', source);
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    } catch (error) {
      next(error);
    }
  });
}

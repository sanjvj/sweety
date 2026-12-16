// https://tailwindcss.com/docs/installation/using-vite
import tailwindcss from '@tailwindcss/vite';
export default {
  plugins: [tailwindcss()],
  server: {
    proxy: {
      '/readings': 'http://127.0.0.1:3000',
      '/reports': 'http://127.0.0.1:3000',
      '/auth': 'http://127.0.0.1:3000',
    },
  },
};

// https://tailwindcss.com/docs/installation/using-vite
import tailwindcss from '@tailwindcss/vite';
export default {
  plugins: [tailwindcss()],
  server: { proxy: { '/auth': 'http://127.0.0.1:3000' } },
};

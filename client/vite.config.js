import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The shop lives at /shop on the main site. Dev: its api and images are served by the Node server (cd server && npm run dev).
export default defineConfig({
  base: '/shop/',
  plugins: [react()],
  server: { proxy: { '/shop/api': 'http://localhost:3000', '/shop/images': 'http://localhost:3000' } },
});

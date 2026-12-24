import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev: /api and /images are served by the Node server (cd server && npm run dev).
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3000', '/images': 'http://localhost:3000' } },
});

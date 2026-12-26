import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));

// Optional server/.env (KEY=value lines) for local dev; on cPanel set the variables in the Node.js app screen instead.
const envFile = path.join(here, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

const env = process.env;
export default {
  logFile: env.LOG_FILE || path.join(here, 'error.log'),
  port: Number(env.PORT) || 3000, // Passenger supplies PORT/a socket itself on cPanel
  // URL path the app is mounted at; must match `base` in client/vite.config.js.
  basePath: (env.BASE_PATH ?? '/shop').replace(/\/+$/, ''),
  db: {
    host: env.DB_HOST || 'localhost',
    port: Number(env.DB_PORT) || 3306,
    database: env.DB_NAME || 'shop',
    user: env.DB_USER || 'root',
    password: env.DB_PASS || '',
  },
  // Product images live in <imagesDir>/<productId>/1.jpg, 2.jpg, ... and are served at /images/products/...
  imagesDir: env.IMAGES_DIR || path.resolve(here, '../client/public/images/products'),
  // Built React app; if present it is served too (single-app deployment).
  clientDir: env.CLIENT_DIR || path.resolve(here, '../client/dist'),
};

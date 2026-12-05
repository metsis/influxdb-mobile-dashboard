import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { loadConfig } from './config.js';
import { loadDotEnv } from './env.js';
import { createDashboard } from './influx.js';
import { apiRoutes } from './routes/api.js';

loadDotEnv();
const cfg = loadConfig();

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } });
const dashboard = createDashboard(cfg);

await app.register(apiRoutes, { prefix: '/api', dashboard, fields: cfg.FIELDS });

const staticDir = cfg.STATIC_DIR ?? fileURLToPath(new URL('../../web/dist', import.meta.url));
if (existsSync(staticDir)) {
  await app.register(fastifyStatic, {
    root: staticDir,
    // Hashed assets can be cached forever; index.html must always revalidate.
    setHeaders(res, path) {
      res.setHeader('cache-control', path.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  });
} else {
  app.log.warn(`No built UI at ${staticDir}; serving API only (use the Vite dev server for the UI).`);
}

const shutdown = async () => {
  await app.close();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

await app.listen({ host: cfg.HOST, port: cfg.PORT });

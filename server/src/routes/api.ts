import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Dashboard } from '../influx.js';
import { RANGES } from '../queries.js';

export async function apiRoutes(app: FastifyInstance, opts: { dashboard: Dashboard; fields: string[] }) {
  const { dashboard } = opts;
  const range = z.enum(RANGES).default('24h');
  const field = z.enum(opts.fields as [string, ...string[]]);

  const historyQuery = z.object({ sensor: z.string().min(1).max(200), range });
  const compareQuery = z.object({ field, range });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof z.ZodError) {
      return reply.code(400).send({ error: 'Bad request', issues: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`) });
    }
    req.log.error(err);
    return reply.code(502).send({ error: 'Upstream query failed', message: err instanceof Error ? err.message : String(err) });
  });

  app.addHook('onSend', async (_req, reply) => {
    reply.header('cache-control', 'no-store');
  });

  app.get('/health', async (_req, reply) => {
    const h = await dashboard.health();
    return reply.code(h.ok ? 200 : 503).send(h);
  });
  app.get('/meta', () => dashboard.meta());
  app.get('/overview', () => dashboard.overview());
  app.get('/history', (req) => {
    const q = historyQuery.parse(req.query);
    return dashboard.history(q.sensor, q.range);
  });
  app.get('/compare', (req) => {
    const q = compareQuery.parse(req.query);
    return dashboard.compare(q.field, q.range);
  });
  app.get('/*', (_req, reply) => reply.code(404).send({ error: 'Not found' }));
}

import Fastify from 'fastify';
import cors from '@fastify/cors';
import { config, missingCredentials } from './config.js';
import { buildPortfolio, type Portfolio } from './portfolio.js';
import { runSync, syncStatus } from './sync.js';

const app = Fastify({ logger: { level: 'info' } });
await app.register(cors, { origin: [/^http:\/\/(localhost|127\.0\.0\.1):\d+$/] });

// Pequeño caché para no golpear la API si el front refresca seguido.
let cache: { at: number; data: Portfolio } | null = null;
const CACHE_MS = 5_000;
const AUTO_SYNC_MS = 60_000;

// Aceptar POST sin cuerpo desde cualquier cliente (ej. PowerShell manda form-urlencoded)
app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, (_req, _body, done) => done(null, {}));

app.get('/api/health', async () => ({
  ok: true,
  credentials: missingCredentials().length === 0,
  missing: missingCredentials(),
}));

app.get('/api/portfolio', async (_req, reply) => {
  const missing = missingCredentials();
  if (missing.length) {
    return reply.code(400).send({ code: 'err_missingCredentials', params: { vars: missing.join(', ') }, error: `Faltan variables en .env: ${missing.join(', ')}` });
  }
  // Sincronización incremental en segundo plano si pasó más de un minuto: las compras nuevas aparecen en el siguiente refresco.
  const st = syncStatus();
  if (!st.running && (!st.lastResult || Date.now() - st.lastResult.finishedAt > AUTO_SYNC_MS)) {
    void runSync()
      .then(() => {
        cache = null;
      })
      .catch((e) => app.log.error(e, 'sync error'));
  }
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;
  const data = await buildPortfolio();
  cache = { at: Date.now(), data };
  return data;
});

app.get('/api/sync', async () => syncStatus());

app.post('/api/sync', async (_req, reply) => {
  if (missingCredentials().length) {
    const vars = missingCredentials().join(', ');
    return reply.code(400).send({ code: 'err_missingCredentials', params: { vars }, error: `Faltan variables en .env: ${vars}` });
  }
  const result = await runSync();
  cache = null;
  return result;
});

app.setErrorHandler((err, _req, reply) => {
  app.log.error(err);
  reply.code(500).send({ error: err instanceof Error ? err.message : String(err) });
});

await app.listen({ host: '127.0.0.1', port: config.port });

// Sincronización inicial y periódica del historial de compras
if (missingCredentials().length === 0) {
  const doSync = () =>
    runSync()
      .then((r) => {
        app.log.info({ added: r.added, total: r.totalStored, perCategory: r.perCategory }, 'sync ok');
        cache = null;
      })
      .catch((e) => app.log.error(e, 'sync error'));
  void doSync();
  setInterval(doSync, config.syncIntervalMinutes * 60_000).unref();
} else {
  app.log.warn(`Faltan variables en .env: ${missingCredentials().join(', ')} — copiá .env.example a .env y completalo.`);
}

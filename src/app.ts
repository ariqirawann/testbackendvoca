import Fastify from 'fastify';
import healthRoutes from './routes/health.js';
import ingestRoutes from './routes/ingest.js';
import edgeRoutes from './routes/edge.js';

// Modular monolith: satu aplikasi Fastify, modul dipasang sebagai plugin.
export function buildApp() {
  const app = Fastify({ logger: true, bodyLimit: 256 * 1024 });
  app.register(healthRoutes);
  app.register(ingestRoutes);
  app.register(edgeRoutes);
  return app;
}

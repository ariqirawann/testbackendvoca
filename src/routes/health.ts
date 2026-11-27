import type { FastifyInstance } from 'fastify';
import { sql } from '../db/client.js';

// VOCA13: health check. Juga memeriksa koneksi database (Neon).
export default async function healthRoutes(app: FastifyInstance) {
  app.get('/health', async (_req, reply) => {
    try {
      await sql`select 1`;
      return { status: 'ok', db: 'ok', time: new Date().toISOString() };
    } catch (err) {
      app.log.error(err);
      return reply.code(503).send({ status: 'degraded', db: 'error' });
    }
  });
}

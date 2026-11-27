import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildApp } from '../src/app.js';

// Entry point Vercel: semua path di-rewrite ke /api (lihat vercel.json).
// Fastify dijalankan di atas handler Node biasa.
const app = buildApp();
const ready = app.ready();

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await ready;
  app.server.emit('request', req, res);
}

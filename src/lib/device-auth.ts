import { createHash } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { devices } from '../db/schema.js';

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Autentikasi perangkat edge dengan header `Authorization: Bearer <token>`.
 * Mengembalikan baris device, atau null bila sudah dibalas 401.
 */
export async function requireDevice(req: FastifyRequest, reply: FastifyReply) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    reply.code(401).send({ error: 'unauthorized', message: 'token perangkat diperlukan' });
    return null;
  }
  const [device] = await db
    .select()
    .from(devices)
    .where(eq(devices.tokenHash, hashToken(token)))
    .limit(1);
  if (!device) {
    reply.code(401).send({ error: 'unauthorized', message: 'token perangkat tidak valid' });
    return null;
  }
  return device;
}

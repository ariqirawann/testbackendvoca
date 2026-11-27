import type { FastifyInstance } from 'fastify';
import { and, eq, gt, inArray } from 'drizzle-orm';
import { db } from '../db/client.js';
import { cameras, devices, streamRequests } from '../db/schema.js';
import { requireDevice } from '../lib/device-auth.js';

const POLL_WAIT_MS = Number(process.env.POLL_WAIT_MS ?? 20000);
const POLL_STEP_MS = 1000;

type HeartbeatBody = {
  device_code: string;
  status: string;
  sent_at?: string;
  cameras?: { camera_code: string; status: string }[];
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default async function edgeRoutes(app: FastifyInstance) {
  // VOCA11: heartbeat dari edge. Memperbarui status perangkat dan kamera.
  app.post<{ Body: HeartbeatBody }>(
    '/edge/heartbeat',
    {
      schema: {
        body: {
          type: 'object',
          required: ['device_code', 'status'],
          properties: {
            device_code: { type: 'string', minLength: 1, maxLength: 64 },
            status: { type: 'string', minLength: 1, maxLength: 32 },
            sent_at: { type: 'string' },
            cameras: {
              type: 'array',
              items: {
                type: 'object',
                required: ['camera_code', 'status'],
                properties: {
                  camera_code: { type: 'string' },
                  status: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
    async (req, reply) => {
      const device = await requireDevice(req, reply);
      if (!device) return;
      if (req.body.device_code !== device.deviceCode) {
        return reply.code(403).send({ error: 'forbidden', message: 'device_code tidak cocok dengan token' });
      }

      const now = new Date();
      await db
        .update(devices)
        .set({ status: req.body.status, lastSeenAt: now })
        .where(eq(devices.id, device.id));

      for (const cam of req.body.cameras ?? []) {
        await db
          .update(cameras)
          .set({ status: cam.status, lastSeenAt: now })
          .where(and(eq(cameras.deviceId, device.id), eq(cameras.cameraCode, cam.camera_code)));
      }
      return { ok: true };
    },
  );

  // VOCA10: long polling oleh edge. Mengembalikan permintaan tayangan yang menunggu, atau 204.
  app.get('/edge/poll', async (req, reply) => {
    const device = await requireDevice(req, reply);
    if (!device) return;

    const deadline = Date.now() + POLL_WAIT_MS;
    while (Date.now() < deadline) {
      const pending = await db
        .select({ id: streamRequests.id, cameraCode: cameras.cameraCode, expiresAt: streamRequests.expiresAt })
        .from(streamRequests)
        .innerJoin(cameras, eq(streamRequests.cameraId, cameras.id))
        .where(
          and(
            eq(cameras.deviceId, device.id),
            eq(streamRequests.status, 'pending'),
            gt(streamRequests.expiresAt, new Date()),
          ),
        );

      if (pending.length > 0) {
        const ids = pending.map((p) => p.id);
        await db
          .update(streamRequests)
          .set({ status: 'picked', pickedAt: new Date() })
          .where(inArray(streamRequests.id, ids));
        return {
          requests: pending.map((p) => ({ id: p.id, camera_code: p.cameraCode, expires_at: p.expiresAt })),
        };
      }
      await sleep(POLL_STEP_MS);
    }
    return reply.code(204).send();
  });
}

import type { FastifyInstance } from 'fastify';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '../db/client.js';
import { cameras, countEvents } from '../db/schema.js';
import { requireDevice } from '../lib/device-auth.js';

type IngestEvent = {
  event_id: string;
  camera_code: string;
  kind: 'accepted' | 'rejected';
  track_id: number;
  confidence: number;
  counted_at: string;
};

const ingestBody = {
  type: 'object',
  required: ['events'],
  additionalProperties: false,
  properties: {
    events: {
      type: 'array',
      minItems: 1,
      maxItems: 100,
      items: {
        type: 'object',
        required: ['event_id', 'camera_code', 'kind', 'track_id', 'confidence', 'counted_at'],
        additionalProperties: false,
        properties: {
          event_id: { type: 'string', format: 'uuid' },
          camera_code: { type: 'string', minLength: 1, maxLength: 64 },
          kind: { type: 'string', enum: ['accepted', 'rejected'] },
          track_id: { type: 'integer' },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
          counted_at: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
} as const;

// VOCA04: ingest batch hitungan dari edge. Idempoten berdasarkan event_id.
export default async function ingestRoutes(app: FastifyInstance) {
  app.post('/ingest/counts', { schema: { body: ingestBody } }, async (req, reply) => {
    const device = await requireDevice(req, reply);
    if (!device) return;

    const events = (req.body as { events: IngestEvent[] }).events;
    const codes = [...new Set(events.map((e) => e.camera_code))];

    // Kamera harus terdaftar pada perangkat ini.
    const cams = await db
      .select({ id: cameras.id, code: cameras.cameraCode })
      .from(cameras)
      .where(and(eq(cameras.deviceId, device.id), inArray(cameras.cameraCode, codes)));
    const cameraId = new Map(cams.map((c) => [c.code, c.id]));
    const unknown = codes.filter((c) => !cameraId.has(c));
    if (unknown.length > 0) {
      return reply.code(400).send({ error: 'unknown_camera', cameras: unknown });
    }

    const rows = events.map((e) => ({
      eventId: e.event_id,
      cameraId: cameraId.get(e.camera_code)!,
      kind: e.kind,
      trackId: e.track_id,
      confidence: e.confidence,
      countedAt: new Date(e.counted_at),
    }));

    // ON CONFLICT DO NOTHING: event_id yang sudah ada diabaikan (idempoten).
    const inserted = await db
      .insert(countEvents)
      .values(rows)
      .onConflictDoNothing({ target: countEvents.eventId })
      .returning({ id: countEvents.id });

    return { accepted: inserted.length, ignored: rows.length - inserted.length };
  });
}

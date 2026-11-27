import {
  bigserial,
  boolean,
  index,
  integer,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// Enam tabel utama sesuai arsitektur (C300 bagian 2.3) + kolom yang disepakati di PRD.

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull(), // 'admin' | 'manajemen'
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(), // HASH dari session ID acak, bukan ID mentahnya
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
});

export const devices = pgTable('devices', {
  id: uuid('id').primaryKey().defaultRandom(),
  deviceCode: text('device_code').notNull().unique(),
  tokenHash: text('token_hash').notNull().unique(), // SHA-256 dari token perangkat
  status: text('status').notNull().default('offline'),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
});

export const cameras = pgTable(
  'cameras',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    deviceId: uuid('device_id')
      .notNull()
      .references(() => devices.id, { onDelete: 'cascade' }),
    cameraCode: text('camera_code').notNull(), // cam_accepted | cam_reject
    label: text('label').notNull(),
    status: text('status').notNull().default('offline'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
  },
  (t) => [uniqueIndex('cameras_device_code_uidx').on(t.deviceId, t.cameraCode)],
);

export const countEvents = pgTable(
  'count_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    eventId: uuid('event_id').notNull().unique(), // kunci idempotensi
    cameraId: uuid('camera_id')
      .notNull()
      .references(() => cameras.id),
    kind: text('kind').notNull(), // 'accepted' | 'rejected'
    trackId: integer('track_id').notNull(),
    confidence: real('confidence').notNull(),
    countedAt: timestamp('counted_at', { withTimezone: true }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('count_events_counted_at_idx').on(t.countedAt),
    index('count_events_camera_counted_idx').on(t.cameraId, t.countedAt),
  ],
);

export const streamRequests = pgTable('stream_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  cameraId: uuid('camera_id')
    .notNull()
    .references(() => cameras.id, { onDelete: 'cascade' }),
  requestedBy: uuid('requested_by').references(() => users.id, { onDelete: 'set null' }),
  status: text('status').notNull().default('pending'), // pending | picked | expired
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  pickedAt: timestamp('picked_at', { withTimezone: true }),
});

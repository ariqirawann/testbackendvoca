import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error('DATABASE_URL belum diatur (lihat .env.example)');
}

// prepare: false agar kompatibel dengan pooler Neon (PgBouncer mode transaksi).
export const sql = postgres(url, { ssl: 'require', max: 5, prepare: false });
export const db = drizzle(sql, { schema });

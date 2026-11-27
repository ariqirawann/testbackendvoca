import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

// Migrasi memakai koneksi LANGSUNG (non-pooled) ke Neon, bukan host "-pooler".
// Simpan di .env sebagai MIGRATION_DATABASE_URL; bila kosong, DATABASE_URL dipakai.
export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL ?? '',
  },
});

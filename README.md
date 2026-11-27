# Backend Voca Water (kerangka tahap uji)

Kerangka awal backend platform monitoring TEFA Voca Water: **Fastify + Drizzle ORM + PostgreSQL (Neon)**, ditulis dalam TypeScript.

Dideploy sementara ke **Vercel** untuk uji awal. Rancangan produksi tetap satu VPS (lihat `arsitektur-web-app-voca-water.md`). Baru bagian ingest, heartbeat, dan poll yang diimplementasikan; login, RBAC, dashboard, dan kamera belum.

## Endpoint yang ada

| ID | Endpoint | Keterangan |
|---|---|---|
| VOCA13 | `GET /health` | Cek server dan koneksi database |
| VOCA04 | `POST /ingest/counts` | Batch hitungan dari edge, idempoten berdasarkan `event_id` |
| VOCA11 | `POST /edge/heartbeat` | Status perangkat dan kamera |
| VOCA10 | `GET /edge/poll` | Long polling permintaan tayangan (belum ada pengirimnya) |

Autentikasi perangkat: header `Authorization: Bearer <DEVICE_TOKEN>`. Token dibuat dengan `npm run device:create`.

## Langkah 1: Buat database di Neon

1. Login ke [console.neon.tech](https://console.neon.tech) dan buat project (misalnya `voca-water`).
2. Buka **Connection Details** (tombol **Connect**) dan salin dua connection string:
   - **Pooled** (host berakhiran `-pooler`): untuk `DATABASE_URL` (aplikasi di Vercel).
   - **Direct** (host tanpa `-pooler`): untuk `MIGRATION_DATABASE_URL` (migrasi Drizzle).
3. Pastikan `sslmode=require` ada di string koneksi.

## Langkah 2: Konfigurasi lokal

```powershell
cd backend
npm install
copy .env.example .env
```

Isi `.env` dengan dua connection string dari Neon. Jangan commit `.env`.

## Langkah 3: Buat migrasi dari skema

Skema ada di `src/db/schema.ts`. Hasilkan file SQL migrasi:

```powershell
npm run db:generate
```

Perintah ini membuat folder `drizzle/` berisi `0000_<nama>.sql` dan metadata. Simpan folder ini di Git, karena itu riwayat skema.

## Langkah 4: Jalankan migrasi ke Neon

Ada dua cara. **Pilih salah satu, jangan keduanya** pada database yang sama.

### Cara A (disarankan): Drizzle migrate

```powershell
npm run db:migrate
```

Drizzle membuat tabel `drizzle.__drizzle_migrations` untuk mencatat migrasi yang sudah diterapkan, sehingga aman dijalankan ulang.

### Cara B: SQL Editor Neon

1. Di Neon, buka project lalu **SQL Editor**.
2. Buka `drizzle/0000_<nama>.sql` di editor lokal, salin isinya, tempel di SQL Editor, lalu klik **Run**.
3. Dengan cara ini tabel `__drizzle_migrations` tidak terisi. Jika nanti ingin memakai `db:migrate`, catat manual atau pilih Cara A sejak awal.

Setelah migrasi, buka `sql/verify.sql` di SQL Editor untuk memeriksa tabel-tabel sudah ada.

## Langkah 5: Buat perangkat dan token

```powershell
npm run device:create -- wokwi-esp32-01
npm run device:create -- jetson-sim-01
```

Script ini menampilkan `DEVICE_TOKEN` **sekali saja**. Salin ke `sketch.ino` dan environment simulator. Menjalankan ulang untuk kode yang sama akan membuat token baru dan membatalkan token lama.

## Langkah 6: Jalankan lokal

```powershell
npm run dev
```

Uji dengan Postman atau curl:

```powershell
curl http://localhost:3000/health
```

## Langkah 7: Deploy ke Vercel (uji awal)

1. Push folder `backend` ke repo Git, atau pilih folder `backend` sebagai **Root Directory** saat import di Vercel.
2. Di Vercel, buka **Settings > Environment Variables**, lalu tambahkan `DATABASE_URL` (pooled) dan `POLL_WAIT_MS`.
3. Deploy. Catat URL-nya, misalnya `https://voca-water-backend.vercel.app`. Nilai ini untuk `BACKEND_BASE` dan `BACKEND_URL`.

### Catatan Vercel

- `POLL_WAIT_MS` default 20 detik. Fungsi serverless Vercel punya batas durasi, jadi bila `/edge/poll` terputus, turunkan nilainya (mis. 8000) sebelum deploy.
- Fungsi serverless tidak menjaga koneksi antarrequest. Pool `max: 5` per instance dibuat ulang saat cold start, dan ini wajar untuk tahap uji.
- Uji long polling dan kamera hanya bermakna di VPS, sesuai catatan di `simulasi-iot/README.md`.

## Skrip

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server lokal dengan reload otomatis |
| `npm run typecheck` | Cek tipe TypeScript |
| `npm run db:generate` | Buat migrasi dari `src/db/schema.ts` |
| `npm run db:migrate` | Terapkan migrasi ke Neon |
| `npm run db:studio` | Buka Drizzle Studio untuk melihat data |
| `npm run device:create -- <code>` | Buat perangkat dan token |

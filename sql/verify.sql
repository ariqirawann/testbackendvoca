-- Jalankan di Neon > SQL Editor untuk memeriksa hasil migrasi dan uji ingest.

-- 1. Daftar tabel (harus ada: users, sessions, devices, cameras, count_events, stream_requests)
select table_name
from information_schema.tables
where table_schema = 'public'
order by table_name;

-- 2. Perangkat dan kameranya
select d.device_code, d.status, d.last_seen_at, c.camera_code, c.status as camera_status
from devices d
left join cameras c on c.device_id = d.id
order by d.device_code, c.camera_code;

-- 3. Jumlah event per kamera dan jenis (cek setelah uji ingest)
select c.camera_code, e.kind, count(*) as jumlah
from count_events e
join cameras c on c.id = e.camera_id
group by c.camera_code, e.kind
order by c.camera_code, e.kind;

-- 4. Pastikan tidak ada event_id ganda (seharusnya 0 baris, karena event_id unik)
select event_id, count(*)
from count_events
group by event_id
having count(*) > 1;

-- 5. Event terbaru
select event_id, kind, track_id, confidence, counted_at, received_at
from count_events
order by received_at desc
limit 10;

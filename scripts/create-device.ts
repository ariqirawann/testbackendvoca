import 'dotenv/config';
import { createHash, randomBytes } from 'node:crypto';
import { sql, db } from '../src/db/client.js';
import { cameras, devices } from '../src/db/schema.js';

// Pemakaian: npm run device:create -- <device_code>
// Membuat (atau memutar ulang token) perangkat dan dua kamera default.
// Token asli hanya ditampilkan sekali; di database hanya hash-nya yang disimpan.

const deviceCode = process.argv[2];
if (!deviceCode) {
  console.error('Pemakaian: npm run device:create -- <device_code>');
  process.exit(1);
}

const token = randomBytes(32).toString('base64url');
const tokenHash = createHash('sha256').update(token).digest('hex');

const [device] = await db
  .insert(devices)
  .values({ deviceCode, tokenHash })
  .onConflictDoUpdate({ target: devices.deviceCode, set: { tokenHash } })
  .returning();

for (const code of ['cam_accepted', 'cam_reject']) {
  await db
    .insert(cameras)
    .values({ deviceId: device.id, cameraCode: code, label: code })
    .onConflictDoNothing({ target: [cameras.deviceId, cameras.cameraCode] });
}

console.log(`Perangkat: ${deviceCode}`);
console.log(`DEVICE_TOKEN (simpan sekarang, tidak ditampilkan lagi):\n${token}`);

await sql.end();

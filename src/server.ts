import 'dotenv/config';
import { buildApp } from './app.js';

// Entry point lokal (npm run dev / npm start). Di Vercel, lihat api/index.ts.
const app = buildApp();
const port = Number(process.env.PORT ?? 3000);

app.listen({ port, host: '0.0.0.0' }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});

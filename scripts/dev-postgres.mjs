// Chạy PostgreSQL thật (nhúng) cho môi trường DEV/TEST trên máy không có Docker.
// KHÔNG dùng cho production. Dữ liệu lưu tại ./.data/pg (đã .gitignore).
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import path from 'node:path';

const port = Number(process.env.DEV_PG_PORT ?? 54329);
const dataDir = path.resolve('.data/pg');
const fresh = !existsSync(path.join(dataDir, 'PG_VERSION'));

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'dato',
  password: 'dato_dev_only',
  port,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  postgresFlags: ['-c', 'max_connections=300'],
});

if (fresh) await pg.initialise();
await pg.start();
for (const db of ['dato_dev', 'dato_test']) {
  try { await pg.createDatabase(db); } catch { /* đã tồn tại */ }
}
console.log(`[dev-postgres] PostgreSQL đang chạy tại postgresql://dato:dato_dev_only@localhost:${port}/dato_dev (Ctrl+C để dừng)`);

const stop = async () => { await pg.stop(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);

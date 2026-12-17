// Tạo kho puzzle dự phòng (đã kiểm tra có nghiệm + đạt ngưỡng độ khó) cho từng màn.
// Dùng khi generator quá số lần thử. Chạy lại khi đổi DIFFICULTY_VERSION: pnpm puzzles:pool
import { writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { generatePoolCandidate, type PoolEntry } from '../lib/game/generator';

const PER_LEVEL = 40;
const pool: Record<string, PoolEntry[]> = {};
for (let level = 1; level <= 8; level++) {
  const entries: PoolEntry[] = [];
  const seen = new Set<string>();
  while (entries.length < PER_LEVEL) {
    const e = generatePoolCandidate(level, randomBytes(16).toString('hex'));
    if (e && !seen.has(e.kinds + e.solution)) {
      seen.add(e.kinds + e.solution);
      entries.push(e);
    }
  }
  pool[String(level)] = entries;
  console.log(`level ${level}: ${entries.length}`);
}
writeFileSync('lib/game/fallback-pool.json', JSON.stringify(pool));

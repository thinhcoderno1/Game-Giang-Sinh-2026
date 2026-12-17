// Đo phân bố độ khó của generator để cân bằng. Chạy: pnpm tsx scripts/measure-puzzles.ts [count] [raw]
// raw = bỏ ngưỡng độ khó để xem phân bố tự nhiên.
import { generateWithParams } from '../lib/game/generator';
import { LEVEL_PARAMS } from '../lib/game/levels';

const count = Number(process.argv[2] ?? 60);
const raw = process.argv[3] === 'raw';
const pct = (arr: number[], p: number) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]!; };
for (let level = 1; level <= 8; level++) {
  const base = LEVEL_PARAMS[level]!;
  const p = raw ? { ...base, minWaves: 0, maxFirstWaveRatio: 1, candidates: 1 } : base;
  const rows: Record<string, number>[] = [];
  let fb = 0;
  const rej: Record<string, number> = {};
  for (let i = 0; i < count; i++) {
    const t = performance.now();
    const g = generateWithParams(level, p, `measure-${level}-${i}`, (r) => { rej[r] = (rej[r] ?? 0) + 1; });
    if (g.source === 'fallback') fb++;
    rows.push({ ms: performance.now() - t, att: g.attempts, unres: g.metrics.unresolvedAfterPropagation, dec: g.metrics.decisions, waves: g.metrics.waves, obv: Math.round(100 * g.metrics.firstWaveResolved / g.metrics.rotatable), active: g.metrics.activeCells, empty: g.metrics.emptyCells, tee: g.metrics.shapes.tee ?? 0, cross: g.metrics.shapes.cross ?? 0 });
  }
  const col = (k: string) => rows.map((r) => r[k]!);
  const d = (k: string) => `${k} p10/p50/p90=${pct(col(k), 0.1).toFixed(0)}/${pct(col(k), 0.5).toFixed(0)}/${pct(col(k), 0.9).toFixed(0)}`;
  console.log(`L${level} ${p.size}x${p.size} s=${p.sinks} | ${d('ms')} | ${d('active')} | ${d('empty')} | ${d('unres')} | ${d('dec')} | ${d('waves')} | ${d('obv')} | ${d('tee')} | fb ${fb} | rej ${JSON.stringify(rej)}`);
}

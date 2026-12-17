import { describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { generatePuzzle, transformCandidate } from '@/lib/game/generator';
import { LEVEL_PARAMS } from '@/lib/game/levels';
// V2: engine "Nối mạch" dùng 8 cấu hình kho dự phòng (poolLevel) — kiểm tra theo cấu hình thay vì theo màn
const LEVELS = Object.entries(LEVEL_PARAMS).map(([k, p]) => ({ level: Number(k), size: p.size, sinks: p.sinks, obstacles: p.obstacles }));
import { evaluate, evaluateMasks, isActive, type TileKind } from '@/lib/game/engine';
import { rotationsForMasks, solve } from '@/lib/game/solver';
import pool from '@/lib/game/fallback-pool.json';

const PER_LEVEL = 100;

describe('GAME-08: sinh 100 puzzle mỗi màn — tất cả có nghiệm, không thắng sẵn, đúng ràng buộc', () => {
  for (const def of LEVELS) {
    it(`Màn ${def.level} (${def.size}x${def.size}, ${def.sinks} máy chủ, ${def.obstacles.join('–')} vật cản)`, () => {
      const params = LEVEL_PARAMS[def.level]!;
      const layouts = new Set<string>();
      for (let i = 0; i < PER_LEVEL; i++) {
        const g = generatePuzzle(def.level, randomBytes(16).toString('hex'));
        const { layout } = g;
        expect(layout.size).toBe(def.size);
        expect(layout.tiles).toHaveLength(def.size * def.size);
        const kinds = layout.tiles.map((t) => t.kind);
        expect(kinds.filter((k) => k === 'source')).toHaveLength(1);
        expect(kinds.filter((k) => k === 'sink')).toHaveLength(def.sinks);
        const blocks = kinds.filter((k) => k === 'block').length;
        expect(blocks).toBeGreaterThanOrEqual(def.obstacles[0]);
        expect(blocks).toBeLessThanOrEqual(def.obstacles[1]);
        // Nguồn/đích khóa hướng; ô không hoạt động không có cổng
        for (const t of layout.tiles) {
          if (t.kind === 'source' || t.kind === 'sink') expect(t.locked).toBe(true);
          if (!isActive(t.kind)) expect(t.mask).toBe(0);
        }
        // Không thắng sẵn
        expect(evaluate(layout, layout.tiles.map(() => 0)).solved).toBe(false);
        // Nghiệm của generator thỏa luật
        expect(evaluateMasks(layout, g.solutionMasks).solved).toBe(true);
        const rot = rotationsForMasks(layout, g.solutionMasks);
        expect(evaluate(layout, rot).solved).toBe(true);
        // Solver độc lập tìm được nghiệm
        const st = solve(layout, { maxSolutions: 1 });
        expect(st.solutions).toBeGreaterThanOrEqual(1);
        // Đạt ngưỡng độ khó
        expect(g.metrics.scrambled).toBeGreaterThanOrEqual(Math.ceil(params.minScrambleRatio * g.metrics.rotatable));
        if (g.source === 'generated') expect(g.metrics.waves).toBeGreaterThanOrEqual(params.minWaves);
        layouts.add(layout.tiles.map((t) => `${t.kind[0]}${t.mask}`).join(''));
      }
      // Nhiều biến thể: không trùng bố cục
      expect(layouts.size).toBeGreaterThanOrEqual(PER_LEVEL - 2);
    });
  }
});

describe('Tái lập theo seed', () => {
  it('cùng seed → cùng puzzle; khác seed → khác puzzle', () => {
    const a = generatePuzzle(8, 'seed-a');
    const b = generatePuzzle(8, 'seed-a');
    const c = generatePuzzle(8, 'seed-b');
    expect(JSON.stringify(a.layout)).toBe(JSON.stringify(b.layout));
    expect(JSON.stringify(a.layout)).not.toBe(JSON.stringify(c.layout));
  });
});

describe('Kho dự phòng', () => {
  it('mọi puzzle dự phòng (kể cả 8 phép đối xứng) đều là cây hợp lệ', () => {
    const KIND: Record<string, TileKind> = { S: 'source', T: 'sink', P: 'pipe', B: 'block', E: 'empty' };
    for (const def of LEVELS) {
      const entries = (pool as Record<string, { kinds: string; solution: string }[]>)[String(def.level)]!;
      expect(entries.length).toBeGreaterThanOrEqual(20);
      for (const e of entries) {
        const base = { size: def.size, kinds: [...e.kinds].map((c) => KIND[c]!), solution: [...e.solution].map((h) => parseInt(h, 16)) };
        for (let tr = 0; tr < 8; tr++) {
          const c = transformCandidate(base, tr);
          const layout = { size: def.size, tiles: c.kinds.map((k, i) => ({ kind: k, mask: c.solution[i]!, locked: false })) };
          expect(evaluate(layout, layout.tiles.map(() => 0)).solved).toBe(true);
        }
      }
    }
  });
});

/**
 * Engine 1 — "Nối mạch máy chủ": xoay ô cáp để dẫn tín hiệu từ nguồn tới mọi máy chủ, không cổng hở, không vòng lặp.
 * Bọc engine/generator V1 (lib/game/engine.ts, generator.ts) theo giao diện Engine.
 * Biến thể: classic (hiện cổng hở) · dark (ẩn cổng hở — người chơi tự suy luận).
 */
import { evaluate, fromPublicTiles, toPublicTiles, type PublicTile } from '../engine';
import { generateWithParams } from '../generator';
import type { GenParams } from '../levels';
import { rotationsForMasks } from '../solver';
import type { ChallengeSpec, Engine, GeneratedChallenge } from './types';

export interface CircuitPublic {
  size: number;
  tiles: PublicTile[];
  /** false = biến thể "dark": client không hiển thị chấm cổng hở */
  showOpenPorts: boolean;
}

function paramsOf(spec: ChallengeSpec): GenParams {
  const p = spec.params;
  return {
    size: spec.size,
    sinks: p.sinks ?? 2,
    obstacles: [p.obstaclesMin ?? 0, p.obstaclesMax ?? 1],
    // Gợi ý: một phần đoạn cáp được khóa sẵn ĐÚNG hướng (có biểu tượng ổ khóa) — dùng cho các màn dễ
    lockedPipeRatio: Math.max(0, Math.min(0.8, p.lockedPipeRatio ?? 0)),
    minScrambleRatio: p.minScrambleRatio ?? 0.75,
    maxEmptyRatio: p.maxEmptyRatio ?? 0.2,
    minWaves: p.minWaves ?? 1,
    maxFirstWaveRatio: p.maxFirstWaveRatio ?? 1,
    candidates: p.candidates ?? 1,
    leafSearchIterations: p.leafSearchIterations ?? 600,
    maxAttempts: p.maxAttempts ?? 300,
  };
}

export const circuitEngine: Engine<CircuitPublic> = {
  id: 'circuit',
  generate(spec, seed): GeneratedChallenge<CircuitPublic> {
    // poolLevel: màn V1 có cùng kích thước/số đích — dùng kho dự phòng khi generator không đạt ngưỡng
    const g = generateWithParams(spec.params.poolLevel ?? 1, paramsOf(spec), seed);
    return {
      publicData: { size: g.layout.size, tiles: toPublicTiles(g.layout), showOpenPorts: spec.variant !== 'dark' },
      solution: rotationsForMasks(g.layout, g.solutionMasks),
      metrics: { ...g.metrics } as unknown as Record<string, number | string>,
      source: g.source,
    };
  },
  initialState(p) {
    return p.tiles.map(() => 0);
  },
  stateDomain(p) {
    return { length: p.tiles.length, min: 0, max: 3 };
  },
  check(p, state) {
    const tiles = p.tiles;
    if (state.some((r, i) => tiles[i]!.l === 1 && r % 4 !== 0)) return { solved: false, feedback: { code: 'LOCKED_ROTATED', message: 'Ô khóa không được xoay.' } };
    const ev = evaluate(fromPublicTiles(p.size, tiles), state);
    if (ev.solved) return { solved: true };
    if (ev.hasLoop) return { solved: false, feedback: { code: 'LOOP', message: 'Mạng đang có vòng lặp tín hiệu.' } };
    if (ev.connectedSinks < ev.totalSinks)
      return { solved: false, feedback: { code: 'SINKS', message: `Mới có ${ev.connectedSinks}/${ev.totalSinks} máy chủ nhận tín hiệu.`, count: ev.totalSinks - ev.connectedSinks } };
    return { solved: false, feedback: { code: 'OPEN', message: `Còn ${ev.openPorts.length} cổng hở hoặc đoạn cáp chưa có tín hiệu.`, count: ev.openPorts.length } };
  },
  isPublicData(x): x is CircuitPublic {
    const o = x as CircuitPublic;
    return !!o && Number.isInteger(o.size) && Array.isArray(o.tiles) && o.tiles.length === o.size * o.size && typeof o.showOpenPorts === 'boolean';
  },
};

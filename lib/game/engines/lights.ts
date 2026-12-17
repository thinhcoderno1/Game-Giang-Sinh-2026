/**
 * Engine 2 — "Khởi động lại cụm máy" (họ Lights Out). Thuần TypeScript, dùng chung client/server.
 *
 * Biến thể:
 *  - plus  : bấm 1 máy đảo trạng thái máy đó + 4 máy kề trên/dưới/trái/phải (mod 2)
 *  - cross : bấm 1 máy đảo trạng thái máy đó + 4 máy ở góc chéo (mod 2)
 *  - ring3 : mẫu "plus" nhưng mỗi máy xoay vòng 0 (Tắt) → 1 (Chờ) → 2 (Lỗi) → 0 (mod 3)
 *
 * state[i] = số lần đã bấm ô i, trong 0..modulus-1 (thứ tự bấm không quan trọng nên số lần mod k mô tả đủ bàn).
 * Thắng khi áp các lần bấm lên `initial` cho ra toàn 0.
 * Sinh: từ bàn toàn 0, bấm ngẫu nhiên một tập ô (minPresses..maxPresses ô khác nhau) → `initial`, nên luôn giải được.
 */
import { createRng } from '../rng';
import type { ChallengeSpec, Engine, GeneratedChallenge } from './types';

export type LightsVariant = 'plus' | 'cross' | 'ring3';

export interface LightsPublic {
  size: number;
  variant: LightsVariant;
  /** 2 cho plus/cross, 3 cho ring3 */
  modulus: number;
  /** Trạng thái đèn ban đầu từng ô (0 = tắt) */
  initial: number[];
}

const VARIANTS: readonly LightsVariant[] = ['plus', 'cross', 'ring3'];

export function lightsModulus(variant: LightsVariant): number {
  return variant === 'ring3' ? 3 : 2;
}

/** Các ô bị ảnh hưởng khi bấm ô i (gồm chính nó) */
export function lightsPattern(size: number, variant: LightsVariant, i: number): number[] {
  const r = Math.floor(i / size);
  const c = i % size;
  const deltas: Array<[number, number]> =
    variant === 'cross'
      ? [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]
      : [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
  const out: number[] = [];
  for (const [dr, dc] of deltas) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr >= 0 && rr < size && cc >= 0 && cc < size) out.push(rr * size + cc);
  }
  return out;
}

/** Trạng thái đèn sau khi áp số lần bấm `presses` lên `initial` */
export function applyPresses(p: Pick<LightsPublic, 'size' | 'variant' | 'modulus'>, initial: readonly number[], presses: readonly number[]): number[] {
  const k = p.modulus;
  const out = initial.slice(0, p.size * p.size);
  for (let i = 0; i < presses.length; i++) {
    const n = ((presses[i] ?? 0) % k + k) % k;
    if (n === 0) continue;
    for (const j of lightsPattern(p.size, p.variant, i)) out[j] = ((out[j] ?? 0) + n) % k;
  }
  return out;
}

function generate(spec: ChallengeSpec, seed: string): GeneratedChallenge<LightsPublic> {
  const variant: LightsVariant = (VARIANTS as readonly string[]).includes(spec.variant) ? (spec.variant as LightsVariant) : 'plus';
  const size = spec.size;
  const cells = size * size;
  const k = lightsModulus(variant);
  const rng = createRng(`lights|${variant}|${size}|${seed}`);
  const minP = Math.max(1, Math.min(cells, Math.floor(spec.params.minPresses ?? 3)));
  const maxP = Math.max(minP, Math.min(cells, Math.floor(spec.params.maxPresses ?? minP)));
  const base = { size, variant, modulus: k };

  for (let attempt = 0; attempt < 200; attempt++) {
    const count = minP + rng.int(maxP - minP + 1);
    const order = rng.shuffle(Array.from({ length: cells }, (_, i) => i));
    const presses = new Array<number>(cells).fill(0);
    for (const i of order.slice(0, count)) presses[i] = k === 2 ? 1 : 1 + rng.int(k - 1);
    const initial = applyPresses(base, new Array<number>(cells).fill(0), presses);
    const lit = initial.filter((v) => v !== 0).length;
    if (lit === 0) continue; // tập bấm nằm trong "nhân" của ma trận → bàn đã tắt sẵn, bỏ
    return {
      publicData: { ...base, initial },
      solution: presses.map((n) => (k - n) % k),
      metrics: { presses: count, lit },
      source: 'generated',
    };
  }
  // Dự phòng (thực tế không xảy ra): bấm ô 0 một lần — luôn làm sáng ít nhất ô 0
  const presses = new Array<number>(cells).fill(0);
  presses[0] = 1;
  const initial = applyPresses(base, new Array<number>(cells).fill(0), presses);
  return {
    publicData: { ...base, initial },
    solution: presses.map((n) => (k - n) % k),
    metrics: { presses: 1, lit: initial.filter((v) => v !== 0).length },
    source: 'fallback',
  };
}

export const lightsEngine: Engine<LightsPublic> = {
  id: 'lights',
  generate,
  initialState(p) {
    return new Array<number>(p.size * p.size).fill(0);
  },
  stateDomain(p) {
    return { length: p.size * p.size, min: 0, max: p.modulus - 1 };
  },
  check(p, state) {
    const lights = applyPresses(p, p.initial, state);
    const on = lights.filter((v) => v !== 0).length;
    if (on === 0) return { solved: true };
    return {
      solved: false,
      feedback: { code: 'LIGHTS_ON', message: `Còn ${on} máy chưa về trạng thái Tắt.`, count: on },
    };
  },
  isPublicData(x): x is LightsPublic {
    if (!x || typeof x !== 'object') return false;
    const o = x as Record<string, unknown>;
    const size = o.size;
    const variant = o.variant;
    if (typeof size !== 'number' || !Number.isInteger(size) || size < 2 || size > 12) return false;
    if (typeof variant !== 'string' || !(VARIANTS as readonly string[]).includes(variant)) return false;
    const k = lightsModulus(variant as LightsVariant);
    if (o.modulus !== k) return false;
    const init = o.initial;
    return (
      Array.isArray(init) &&
      init.length === size * size &&
      init.every((v) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < k)
    );
  },
};

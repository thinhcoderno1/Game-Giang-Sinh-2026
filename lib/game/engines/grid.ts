/**
 * Engine 3 — lưới điền số có luật (3 biến thể dùng chung một engine). Thuần TypeScript, dùng chung client/server.
 *
 *  - binary    (Takuzu "Cân bằng bit"): giá trị 0 = trống, 1 = bit "0", 2 = bit "1". Mỗi hàng/cột có số bit 0 và 1
 *               bằng nhau; không có 3 bit giống nhau liền nhau; không có 2 hàng (hoặc 2 cột) hoàn chỉnh giống hệt nhau.
 *  - latin     ("Phân bổ tài nguyên"): 0 = trống, 1..N; mỗi số đúng một lần trên mỗi hàng và cột.
 *  - futoshiki ("Sắp xếp tải máy chủ"): latin + dấu so sánh giữa các ô kề nhau (value[a] < value[b]).
 *
 * state = toàn bộ lưới; ô gợi ý (givens ≠ 0) phải giữ nguyên. check() chấp nhận MỌI lưới thỏa luật
 * (không so với đáp án của generator) và chỉ phản hồi những gì người chơi tự thấy trên bàn.
 *
 * Sinh: dựng lời giải hoàn chỉnh ngẫu nhiên (quay lui + lan truyền ràng buộc, rng có seed) → (futoshiki: chọn dấu so sánh)
 * → bỏ dần gợi ý khi bộ giải chính xác xác nhận vẫn chỉ có DUY NHẤT một lời giải, tới khi đạt tỷ lệ givenRatio
 * (hoặc gần nhất có thể mà vẫn duy nhất).
 */
import { createRng, type Rng } from '../rng';
import type { ChallengeSpec, Engine, GeneratedChallenge } from './types';

export type GridVariant = 'binary' | 'latin' | 'futoshiki';

export interface GridRelation {
  a: number;
  b: number;
  op: '<';
}

export interface GridPublic {
  size: number;
  variant: GridVariant;
  /** 0 = ô trống người chơi điền; khác 0 = ô gợi ý cố định */
  givens: number[];
  /** Chỉ futoshiki: value[a] < value[b], a và b kề nhau theo hàng/cột */
  relations?: GridRelation[];
}

const VARIANTS: readonly GridVariant[] = ['binary', 'latin', 'futoshiki'];

/** Giá trị lớn nhất của một ô (binary: 2; latin/futoshiki: N) */
export function gridMaxValue(p: Pick<GridPublic, 'size' | 'variant'>): number {
  return p.variant === 'binary' ? 2 : p.size;
}

// ───────────────────────── Bộ giải chính xác (bitmask miền giá trị: bit v ⇔ có thể nhận giá trị v) ─────────────────────────

interface Problem {
  n: number;
  variant: GridVariant;
  m: number;
  full: number;
  lines: number[][]; // n hàng rồi n cột
  rels: Array<[number, number]>;
}

function makeProblem(n: number, variant: GridVariant, rels: Array<[number, number]>): Problem {
  const m = variant === 'binary' ? 2 : n;
  const lines: number[][] = [];
  for (let r = 0; r < n; r++) lines.push(Array.from({ length: n }, (_, c) => r * n + c));
  for (let c = 0; c < n; c++) lines.push(Array.from({ length: n }, (_, r) => r * n + c));
  let full = 0;
  for (let v = 1; v <= m; v++) full |= 1 << v;
  return { n, variant, m, full, lines, rels };
}

const isSingle = (d: number) => d !== 0 && (d & (d - 1)) === 0;
const bitValue = (d: number) => 31 - Math.clz32(d); // giá trị của bit cao nhất
const lowValue = (d: number) => 31 - Math.clz32(d & -d);
function popcount(d: number): number {
  let c = 0;
  while (d) {
    d &= d - 1;
    c++;
  }
  return c;
}

/** Lan truyền ràng buộc tới điểm bất động. false = mâu thuẫn. Chỉ loại giá trị chắc chắn sai (đảm bảo đếm chính xác). */
function propagate(pr: Problem, dom: number[]): boolean {
  const { n, lines } = pr;
  let changed = true;
  while (changed) {
    changed = false;
    if (pr.variant === 'binary') {
      const half = n / 2;
      for (let li = 0; li < lines.length; li++) {
        const line = lines[li]!;
        let c1 = 0;
        let c2 = 0;
        let unknown = 0;
        for (const c of line) {
          const d = dom[c]!;
          if (d === 0) return false;
          if (d === 2) c1++;
          else if (d === 4) c2++;
          else unknown++;
        }
        if (c1 > half || c2 > half) return false;
        if (unknown > 0 && (c1 === half || c2 === half)) {
          const fill = c1 === half ? 4 : 2;
          for (const c of line) if (!isSingle(dom[c]!)) dom[c] = fill;
          changed = true;
          continue;
        }
        // không quá 2 bit giống nhau liền nhau
        for (let i = 0; i + 2 < n; i++) {
          const a = line[i]!;
          const b = line[i + 1]!;
          const c = line[i + 2]!;
          const da = dom[a]!;
          const db = dom[b]!;
          const dc = dom[c]!;
          if (isSingle(da) && da === db && db === dc) return false;
          if (isSingle(da) && da === db && !isSingle(dc)) {
            dom[c] = 6 & ~da;
            changed = true;
          } else if (isSingle(db) && db === dc && !isSingle(da)) {
            dom[a] = 6 & ~db;
            changed = true;
          } else if (isSingle(da) && da === dc && !isSingle(db)) {
            dom[b] = 6 & ~da;
            changed = true;
          }
        }
        // hàng/cột hoàn chỉnh không được trùng hàng/cột hoàn chỉnh khác cùng chiều
        if (unknown === 0) {
          const start = li < n ? 0 : n;
          for (let lj = start; lj < start + n; lj++) {
            if (lj === li) continue;
            const other = lines[lj]!;
            let same = true;
            for (let k = 0; k < n; k++) {
              const d = dom[other[k]!]!;
              if (!isSingle(d) || d !== dom[line[k]!]) {
                same = false;
                break;
              }
            }
            if (same) return false;
          }
        }
      }
    } else {
      for (const line of lines) {
        let fixed = 0;
        for (const c of line) {
          const d = dom[c]!;
          if (d === 0) return false;
          if (isSingle(d)) {
            if (fixed & d) return false;
            fixed |= d;
          }
        }
        for (const c of line) {
          const d = dom[c]!;
          if (!isSingle(d) && d & fixed) {
            const nd = d & ~fixed;
            if (nd === 0) return false;
            dom[c] = nd;
            changed = true;
          }
        }
        // "hidden single": giá trị chỉ còn một chỗ đặt được trong hàng/cột
        for (let v = 1; v <= pr.m; v++) {
          const bit = 1 << v;
          if (fixed & bit) continue;
          let where = -1;
          let cnt = 0;
          for (const c of line) {
            if (dom[c]! & bit) {
              cnt++;
              where = c;
            }
          }
          if (cnt === 0) return false;
          if (cnt === 1 && dom[where] !== bit) {
            dom[where] = bit;
            changed = true;
          }
        }
      }
      for (const [a, b] of pr.rels) {
        const da = dom[a]!;
        const db = dom[b]!;
        // value[a] < value[b]
        const maxB = bitValue(db);
        const na = da & ((1 << maxB) - 1);
        const minA = lowValue(da);
        const nb = db & ~((1 << (minA + 1)) - 1);
        if (na === 0 || nb === 0) return false;
        if (na !== da || nb !== db) {
          dom[a] = na;
          dom[b] = nb;
          changed = true;
        }
      }
    }
  }
  return true;
}

interface SearchOut {
  count: number;
  solution: number[] | null;
}

function search(pr: Problem, dom: number[], limit: number, rng: Rng | null, out: SearchOut, budget: { nodes: number }): void {
  if (out.count >= limit || budget.nodes <= 0) return;
  budget.nodes--;
  if (!propagate(pr, dom)) return;
  let best = -1;
  let bestPop = 99;
  for (let i = 0; i < dom.length; i++) {
    const pc = popcount(dom[i]!);
    if (pc > 1 && pc < bestPop) {
      bestPop = pc;
      best = i;
      if (pc === 2) break;
    }
  }
  if (best < 0) {
    out.count++;
    if (!out.solution) out.solution = dom.map(bitValue);
    return;
  }
  const values: number[] = [];
  for (let v = 1; v <= pr.m; v++) if (dom[best]! & (1 << v)) values.push(v);
  if (rng) rng.shuffle(values);
  for (const v of values) {
    const next = dom.slice();
    next[best] = 1 << v;
    search(pr, next, limit, rng, out, budget);
    if (out.count >= limit) return;
  }
}

function domFromGivens(pr: Problem, givens: readonly number[]): number[] {
  return givens.map((g) => (g > 0 ? 1 << g : pr.full));
}

function relPairs(p: GridPublic): Array<[number, number]> {
  return (p.relations ?? []).map((r) => [r.a, r.b]);
}

/** Đếm số lời giải của đề (tối đa `limit`). Chính xác: lan truyền chỉ loại giá trị chắc chắn sai + quay lui đầy đủ. */
export function countGridSolutions(p: GridPublic, limit = 2): number {
  const pr = makeProblem(p.size, p.variant, relPairs(p));
  const out: SearchOut = { count: 0, solution: null };
  search(pr, domFromGivens(pr, p.givens), limit, null, out, { nodes: Number.POSITIVE_INFINITY });
  return out.count;
}

// ───────────────────────── Sinh đề ─────────────────────────

function adjacentPairs(n: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const i = r * n + c;
      if (c + 1 < n) out.push([i, i + 1]);
      if (r + 1 < n) out.push([i, i + n]);
    }
  return out;
}

function generate(spec: ChallengeSpec, seed: string): GeneratedChallenge<GridPublic> {
  const variant: GridVariant = (VARIANTS as readonly string[]).includes(spec.variant) ? (spec.variant as GridVariant) : 'latin';
  let n = Math.max(3, Math.min(9, Math.floor(spec.size)));
  if (variant === 'binary' && n % 2 === 1) n += 1;
  const cells = n * n;
  const rng = createRng(`grid|${variant}|${n}|${seed}`);

  // 1) Lời giải hoàn chỉnh ngẫu nhiên
  const base = makeProblem(n, variant, []);
  let solution: number[] | null = null;
  for (let attempt = 0; attempt < 50 && !solution; attempt++) {
    const out: SearchOut = { count: 0, solution: null };
    search(base, new Array<number>(cells).fill(base.full), 1, rng, out, { nodes: 20_000 });
    solution = out.solution;
  }
  if (!solution) {
    // Dự phòng (thực tế không xảy ra): tìm kiếm tất định không giới hạn — luôn ra một lời giải hợp lệ
    const out: SearchOut = { count: 0, solution: null };
    search(base, new Array<number>(cells).fill(base.full), 1, null, out, { nodes: Number.POSITIVE_INFINITY });
    solution = out.solution ?? [];
  }
  const sol = solution;

  // 2)+3) Thử vài ứng viên (bộ dấu so sánh + thứ tự bỏ gợi ý khác nhau), giữ ứng viên ít gợi ý nhất; dừng sớm khi đạt mục tiêu.
  //   Futoshiki: chọn ngẫu nhiên một phần các cặp kề nhau làm dấu so sánh (theo thứ tự thật của lời giải).
  //   Sau đó bỏ dần gợi ý, chỉ bỏ khi bộ giải chính xác xác nhận đề vẫn có DUY NHẤT một lời giải.
  const target = Math.round(Math.max(0, Math.min(1, spec.params.givenRatio ?? 0.4)) * cells);
  const tries = variant === 'futoshiki' ? 40 : 4;
  let best: { givens: number[]; relations: GridRelation[] | undefined; count: number } | null = null;
  for (let t = 0; t < tries && !(best && best.count <= target); t++) {
    let relations: GridRelation[] | undefined;
    if (variant === 'futoshiki') {
      const pairs = rng.shuffle(adjacentPairs(n));
      const want = Math.max(0, Math.min(pairs.length, Math.round((spec.params.relationRatio ?? 0.35) * pairs.length)));
      relations = pairs
        .slice(0, want)
        .map(([x, y]) => (sol[x]! < sol[y]! ? { a: x, b: y, op: '<' as const } : { a: y, b: x, op: '<' as const }))
        .sort((p, q) => p.a - q.a || p.b - q.b);
    }
    const pr = makeProblem(n, variant, relations ? relations.map((r) => [r.a, r.b]) : []);
    const givens = sol.slice();
    let count = cells;
    for (const i of rng.shuffle(Array.from({ length: cells }, (_, k) => k))) {
      if (count <= target) break;
      const keep = givens[i]!;
      givens[i] = 0;
      const out: SearchOut = { count: 0, solution: null };
      search(pr, domFromGivens(pr, givens), 2, null, out, { nodes: Number.POSITIVE_INFINITY });
      if (out.count === 1) count--;
      else givens[i] = keep;
    }
    if (!best || count < best.count) best = { givens, relations, count };
  }
  const { givens, relations, count } = best!;

  const publicData: GridPublic = relations ? { size: n, variant, givens, relations } : { size: n, variant, givens };
  return {
    publicData,
    solution: sol,
    metrics: {
      givens: count,
      givenRatio: Math.round((count / cells) * 1000) / 1000,
      targetGivens: target,
      relations: relations?.length ?? 0,
    },
    source: 'generated',
  };
}

// ───────────────────────── Kiểm tra luật ─────────────────────────

/** Các ô đang vi phạm luật nhìn thấy được trên bàn (dùng cho cả check và tô sáng xung đột trên UI). */
export function gridConflicts(p: GridPublic, state: readonly number[]): { cells: Set<number>; relations: Set<number>; kind: string | null } {
  const n = p.size;
  const cells = new Set<number>();
  const relations = new Set<number>();
  let kind: string | null = null;
  const at = (r: number, c: number) => state[r * n + c] ?? 0;
  for (let dir = 0; dir < 2; dir++) {
    for (let x = 0; x < n; x++) {
      const idx = (k: number) => (dir === 0 ? x * n + k : k * n + x);
      const val = (k: number) => (dir === 0 ? at(x, k) : at(k, x));
      if (p.variant === 'binary') {
        let c1 = 0;
        let c2 = 0;
        for (let k = 0; k < n; k++) {
          if (val(k) === 1) c1++;
          else if (val(k) === 2) c2++;
        }
        if (c1 > n / 2 || c2 > n / 2) {
          kind ??= 'BALANCE';
          for (let k = 0; k < n; k++) if (val(k) === (c1 > n / 2 ? 1 : 2)) cells.add(idx(k));
        }
        for (let k = 0; k + 2 < n; k++) {
          const v = val(k);
          if (v !== 0 && v === val(k + 1) && v === val(k + 2)) {
            kind ??= 'TRIPLE';
            cells.add(idx(k)).add(idx(k + 1)).add(idx(k + 2));
          }
        }
      } else {
        const seen = new Map<number, number>();
        for (let k = 0; k < n; k++) {
          const v = val(k);
          if (v === 0) continue;
          const prev = seen.get(v);
          if (prev !== undefined) {
            kind ??= 'DUPLICATE';
            cells.add(prev).add(idx(k));
          } else seen.set(v, idx(k));
        }
      }
    }
    // binary: hai hàng (cột) hoàn chỉnh giống hệt nhau
    if (p.variant === 'binary') {
      const lineOf = (x: number) => Array.from({ length: n }, (_, k) => (dir === 0 ? at(x, k) : at(k, x)));
      for (let x = 0; x < n; x++) {
        const lx = lineOf(x);
        if (lx.includes(0)) continue;
        for (let y = x + 1; y < n; y++) {
          const ly = lineOf(y);
          if (ly.every((v, k) => v === lx[k])) {
            kind ??= 'DUP_LINE';
            for (let k = 0; k < n; k++) {
              cells.add(dir === 0 ? x * n + k : k * n + x);
              cells.add(dir === 0 ? y * n + k : k * n + y);
            }
          }
        }
      }
    }
  }
  (p.relations ?? []).forEach((r, ri) => {
    const va = state[r.a] ?? 0;
    const vb = state[r.b] ?? 0;
    if (va !== 0 && vb !== 0 && !(va < vb)) {
      kind ??= 'RELATION';
      relations.add(ri);
      cells.add(r.a).add(r.b);
    }
  });
  return { cells, relations, kind };
}

const KIND_MESSAGE: Record<string, string> = {
  BALANCE: 'Có hàng/cột thừa bit 0 hoặc bit 1.',
  TRIPLE: 'Có 3 bit giống nhau đứng liền nhau.',
  DUP_LINE: 'Có hai hàng (hoặc hai cột) giống hệt nhau.',
  DUPLICATE: 'Có hàng/cột bị trùng số.',
  RELATION: 'Có dấu so sánh chưa được thỏa.',
};

export const gridEngine: Engine<GridPublic> = {
  id: 'grid',
  generate,
  initialState(p) {
    return p.givens.slice();
  },
  stateDomain(p) {
    return { length: p.size * p.size, min: 0, max: gridMaxValue(p) };
  },
  check(p, state) {
    const n = p.size;
    const max = gridMaxValue(p);
    if (state.length !== n * n || state.some((v) => !Number.isInteger(v) || v < 0 || v > max))
      return { solved: false, feedback: { code: 'INVALID', message: 'Trạng thái bàn chơi không hợp lệ.' } };
    if (p.givens.some((g, i) => g !== 0 && state[i] !== g))
      return { solved: false, feedback: { code: 'GIVEN_CHANGED', message: 'Không được sửa ô gợi ý cố định.' } };
    const conflicts = gridConflicts(p, state);
    if (conflicts.kind) return { solved: false, feedback: { code: conflicts.kind, message: KIND_MESSAGE[conflicts.kind] ?? 'Có hàng/cột vi phạm luật.' } };
    const empty = state.filter((v) => v === 0).length;
    if (empty > 0) return { solved: false, feedback: { code: 'EMPTY', message: `Còn ${empty} ô trống.`, count: empty } };
    return { solved: true };
  },
  isPublicData(x): x is GridPublic {
    if (!x || typeof x !== 'object') return false;
    const o = x as Record<string, unknown>;
    const n = o.size;
    const variant = o.variant;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 3 || n > 9) return false;
    if (typeof variant !== 'string' || !(VARIANTS as readonly string[]).includes(variant)) return false;
    if (variant === 'binary' && n % 2 !== 0) return false;
    const max = variant === 'binary' ? 2 : n;
    const g = o.givens;
    if (!Array.isArray(g) || g.length !== n * n || !g.every((v) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max)) return false;
    const rels = o.relations;
    if (variant !== 'futoshiki') return rels === undefined;
    if (!Array.isArray(rels) || rels.length > 2 * n * (n - 1)) return false;
    return rels.every((r: unknown) => {
      if (!r || typeof r !== 'object') return false;
      const { a, b, op } = r as Record<string, unknown>;
      if (op !== '<' || typeof a !== 'number' || typeof b !== 'number' || !Number.isInteger(a) || !Number.isInteger(b)) return false;
      if (a < 0 || b < 0 || a >= n * n || b >= n * n) return false;
      const sameRow = Math.floor(a / n) === Math.floor(b / n) && Math.abs(a - b) === 1;
      const sameCol = Math.abs(a - b) === n;
      return sameRow || sameCol;
    });
  },
};

/**
 * Engine 4 — "Khôi phục ảnh dữ liệu" (Nonogram). Thuần TypeScript, dùng chung client/server.
 *
 * publicData: dãy số gợi ý cho từng hàng (`rows`) và cột (`cols`).
 * QUY ƯỚC: hàng/cột không có ô tô nào có gợi ý là mảng rỗng `[]` (UI hiển thị "0").
 * state[i]: 0 = chưa biết, 1 = tô, 2 = đánh dấu trống (X). Thắng khi tập ô TÔ (giá trị 1) khớp đúng mọi gợi ý
 * hàng và cột (0 và 2 đều tính là trống).
 *
 * Sinh: lấy một hình pixel chủ đề Giáng sinh/công nghệ, co giãn vào lưới, biến đổi đối xứng ngẫu nhiên, đảo ~10–20% ô,
 * rồi bắt buộc BỘ GIẢI THEO DÒNG (suy luận lặp từng hàng/cột) giải trọn — điều này đảm bảo lời giải duy nhất và
 * người chơi giải được bằng suy luận, không cần đoán. Dự phòng: lưới ngẫu nhiên theo mật độ `density`%.
 */
import { createRng, type Rng } from '../rng';
import type { ChallengeSpec, Engine, GeneratedChallenge } from './types';

export interface NonogramPublic {
  size: number;
  rows: number[][];
  cols: number[][];
}

/** Hình pixel gốc ('#' = tô) */
const MOTIFS: Record<string, readonly string[]> = {
  tree: ['...##...', '..####..', '...##...', '.######.', '..####..', '########', '...##...', '..####..'],
  star: ['...##...', '...##...', '########', '.######.', '..####..', '.##..##.', '##....##'],
  gift: ['.##..##.', '..#..#..', '########', '#..##..#', '########', '#..##..#', '#..##..#', '########'],
  bell: ['...##...', '..####..', '.######.', '.######.', '.######.', '########', '########', '...##...'],
  snowflake: ['#..#..#', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '#..#..#'],
  server: ['########', '#......#', '#.####.#', '########', '#......#', '#.####.#', '########', '.#....#.'],
  cloud: ['...###..', '..#####.', '.######.', '########', '########', '.######.'],
  candy: ['..####..', '.##..##.', '.##..##.', '.....##.', '.....##.', '.....##.', '.....##.', '.....##.'],
};
const MOTIF_NAMES = Object.keys(MOTIFS);

/** Dãy gợi ý của một dòng (mảng 0/1 hoặc giá trị state: chỉ giá trị 1 tính là tô) */
export function lineClue(line: readonly number[]): number[] {
  const out: number[] = [];
  let run = 0;
  for (const v of line) {
    if (v === 1) run++;
    else if (run > 0) {
      out.push(run);
      run = 0;
    }
  }
  if (run > 0) out.push(run);
  return out;
}

function rowOf(grid: readonly number[], n: number, r: number): number[] {
  return grid.slice(r * n, r * n + n);
}
function colOf(grid: readonly number[], n: number, c: number): number[] {
  return Array.from({ length: n }, (_, r) => grid[r * n + c] ?? 0);
}

export function cluesOf(grid: readonly number[], n: number): { rows: number[][]; cols: number[][] } {
  return {
    rows: Array.from({ length: n }, (_, r) => lineClue(rowOf(grid, n, r))),
    cols: Array.from({ length: n }, (_, c) => lineClue(colOf(grid, n, c))),
  };
}

const sameClue = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

// ───────────────────────── Bộ giải theo dòng ─────────────────────────

/**
 * Suy luận một dòng: cells có -1 (chưa biết) / 0 (trống) / 1 (tô). Trả về dòng sau suy luận, hoặc null nếu mâu thuẫn.
 * Quy hoạch động: ok(j,i) = các khối j.. đặt được vào [i,n). Sau đó đánh dấu mọi ô có thể tô/trống trong ít nhất một cách đặt.
 */
function solveLine(clue: readonly number[], cells: readonly number[]): number[] | null {
  const n = cells.length;
  const k = clue.length;
  const memo = new Int8Array((k + 1) * (n + 1)).fill(-1);
  const ok = (j: number, i: number): boolean => {
    const key = j * (n + 1) + i;
    const m = memo[key]!;
    if (m !== -1) return m === 1;
    let res = false;
    if (j === k) {
      res = true;
      for (let x = i; x < n; x++) if (cells[x] === 1) { res = false; break; }
    } else {
      const L = clue[j]!;
      if (i < n && cells[i] !== 1 && ok(j, i + 1)) res = true;
      if (!res && i + L <= n) {
        let fits = true;
        for (let x = i; x < i + L; x++) if (cells[x] === 0) { fits = false; break; }
        if (fits && i + L < n && cells[i + L] === 1) fits = false;
        if (fits) res = ok(j + 1, Math.min(n, i + L + 1));
      }
    }
    memo[key] = res ? 1 : 0;
    return res;
  };
  if (!ok(0, 0)) return null;
  const canFill = new Uint8Array(n);
  const canEmpty = new Uint8Array(n);
  const visited = new Uint8Array((k + 1) * (n + 1));
  const mark = (j: number, i: number) => {
    const key = j * (n + 1) + i;
    if (visited[key]) return;
    visited[key] = 1;
    if (j === k) {
      for (let x = i; x < n; x++) canEmpty[x] = 1;
      return;
    }
    const L = clue[j]!;
    if (i < n && cells[i] !== 1 && ok(j, i + 1)) {
      canEmpty[i] = 1;
      mark(j, i + 1);
    }
    if (i + L <= n) {
      let fits = true;
      for (let x = i; x < i + L; x++) if (cells[x] === 0) { fits = false; break; }
      if (fits && i + L < n && cells[i + L] === 1) fits = false;
      if (fits && ok(j + 1, Math.min(n, i + L + 1))) {
        for (let x = i; x < i + L; x++) canFill[x] = 1;
        if (i + L < n) canEmpty[i + L] = 1;
        mark(j + 1, Math.min(n, i + L + 1));
      }
    }
  };
  mark(0, 0);
  const out = cells.slice();
  for (let x = 0; x < n; x++) {
    if (canFill[x] && !canEmpty[x]) out[x] = 1;
    else if (canEmpty[x] && !canFill[x]) out[x] = 0;
    else if (!canFill[x] && !canEmpty[x]) return null;
  }
  return out;
}

/**
 * Giải bằng suy luận theo dòng tới điểm bất động. Trả về lưới 0/1 nếu giải trọn (⇒ lời giải DUY NHẤT), null nếu không.
 * `passes` = số vòng quét (thước đo độ khó).
 */
export function nonogramLineSolve(p: Pick<NonogramPublic, 'size' | 'rows' | 'cols'>): { grid: number[]; passes: number } | null {
  const n = p.size;
  const g = new Array<number>(n * n).fill(-1);
  const dirtyRow = new Array<boolean>(n).fill(true);
  const dirtyCol = new Array<boolean>(n).fill(true);
  let passes = 0;
  let progress = true;
  while (progress) {
    progress = false;
    passes++;
    for (let r = 0; r < n; r++) {
      if (!dirtyRow[r]) continue;
      dirtyRow[r] = false;
      const res = solveLine(p.rows[r] ?? [], rowOf(g, n, r));
      if (!res) return null;
      for (let c = 0; c < n; c++)
        if (g[r * n + c] !== res[c]) {
          g[r * n + c] = res[c]!;
          dirtyCol[c] = true;
          progress = true;
        }
    }
    for (let c = 0; c < n; c++) {
      if (!dirtyCol[c]) continue;
      dirtyCol[c] = false;
      const res = solveLine(p.cols[c] ?? [], colOf(g, n, c));
      if (!res) return null;
      for (let r = 0; r < n; r++)
        if (g[r * n + c] !== res[r]) {
          g[r * n + c] = res[r]!;
          dirtyRow[r] = true;
          progress = true;
        }
    }
  }
  if (g.includes(-1)) return null;
  return { grid: g, passes };
}

// ───────────────────────── Sinh đề ─────────────────────────

function transform(grid: readonly number[], n: number, t: number): number[] {
  const out = new Array<number>(n * n).fill(0);
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      let rr = r;
      let cc = c;
      if (t & 4) [rr, cc] = [cc, rr]; // chuyển vị
      if (t & 1) cc = n - 1 - cc; // lật ngang
      if (t & 2) rr = n - 1 - rr; // lật dọc
      out[rr * n + cc] = grid[r * n + c] ?? 0;
    }
  return out;
}

function motifGrid(rng: Rng, n: number): { grid: number[]; motif: string } {
  const motif = rng.pick(MOTIF_NAMES);
  const src = MOTIFS[motif]!;
  const h = src.length;
  const w = Math.max(...src.map((s) => s.length));
  // Kích thước khung hình: lưới nhỏ dùng toàn bộ, lưới lớn để lề ngẫu nhiên tối đa 2 ô
  const s = n <= 6 ? n : n - rng.int(Math.min(3, n - 5));
  const offR = rng.int(n - s + 1);
  const offC = rng.int(n - s + 1);
  const grid = new Array<number>(n * n).fill(0);
  for (let r = 0; r < s; r++)
    for (let c = 0; c < s; c++) {
      const sr = Math.floor((r * h) / s);
      const sc = Math.floor((c * w) / s);
      if (src[sr]?.[sc] === '#') grid[(r + offR) * n + (c + offC)] = 1;
    }
  return { grid: transform(grid, n, rng.int(8)), motif };
}

function tryGrid(grid: number[], n: number): { pub: NonogramPublic; passes: number } | null {
  if (!grid.includes(1)) return null; // bàn trống sẽ "thắng" ngay từ đầu
  const pub: NonogramPublic = { size: n, ...cluesOf(grid, n) };
  const solved = nonogramLineSolve(pub);
  return solved ? { pub, passes: solved.passes } : null;
}

function generate(spec: ChallengeSpec, seed: string): GeneratedChallenge<NonogramPublic> {
  const n = Math.max(3, Math.min(15, Math.floor(spec.size)));
  const cells = n * n;
  const rng = createRng(`nonogram|${n}|${seed}`);
  const metricsOf = (grid: number[], passes: number, motif: string, attempts: number) => ({
    motif,
    filled: grid.filter((v) => v === 1).length,
    fillRatio: Math.round((grid.filter((v) => v === 1).length / cells) * 1000) / 1000,
    passes,
    attempts,
  });

  for (let attempt = 1; attempt <= 120; attempt++) {
    const { grid, motif } = motifGrid(rng, n);
    const flips = Math.round(cells * (0.1 + rng.next() * 0.1));
    const order = rng.shuffle(Array.from({ length: cells }, (_, i) => i));
    for (const i of order.slice(0, flips)) grid[i] = 1 - (grid[i] ?? 0);
    const res = tryGrid(grid, n);
    if (res) return { publicData: res.pub, solution: grid, metrics: metricsOf(grid, res.passes, motif, attempt), source: 'generated' };
  }
  const density = Math.max(0.2, Math.min(0.85, (spec.params.density ?? 55) / 100));
  for (let attempt = 1; attempt <= 400; attempt++) {
    const grid = Array.from({ length: cells }, () => (rng.next() < density ? 1 : 0));
    const res = tryGrid(grid, n);
    if (res) return { publicData: res.pub, solution: grid, metrics: metricsOf(grid, res.passes, 'random', attempt), source: 'generated' };
  }
  // Dự phòng cuối: tam giác bậc thang (luôn giải được theo dòng)
  const grid = Array.from({ length: cells }, (_, i) => (i % n <= Math.floor(i / n) ? 1 : 0));
  const pub: NonogramPublic = { size: n, ...cluesOf(grid, n) };
  return { publicData: pub, solution: grid, metrics: metricsOf(grid, nonogramLineSolve(pub)?.passes ?? 0, 'fallback', 0), source: 'fallback' };
}

// ───────────────────────── Engine ─────────────────────────

/** Các hàng/cột đang khớp gợi ý (dùng cho check và gạch mờ gợi ý trên UI) */
export function nonogramLineStatus(p: NonogramPublic, state: readonly number[]): { rows: boolean[]; cols: boolean[] } {
  const n = p.size;
  return {
    rows: Array.from({ length: n }, (_, r) => sameClue(lineClue(rowOf(state, n, r)), p.rows[r] ?? [])),
    cols: Array.from({ length: n }, (_, c) => sameClue(lineClue(colOf(state, n, c)), p.cols[c] ?? [])),
  };
}

function validClues(x: unknown, n: number): x is number[][] {
  return (
    Array.isArray(x) &&
    x.length === n &&
    x.every(
      (clue: unknown) =>
        Array.isArray(clue) &&
        clue.every((v) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= n) &&
        (clue as number[]).reduce((s, v) => s + v, 0) + Math.max(0, clue.length - 1) <= n,
    )
  );
}

export const nonogramEngine: Engine<NonogramPublic> = {
  id: 'nonogram',
  generate,
  initialState(p) {
    return new Array<number>(p.size * p.size).fill(0);
  },
  stateDomain(p) {
    return { length: p.size * p.size, min: 0, max: 2 };
  },
  check(p, state) {
    if (state.length !== p.size * p.size) return { solved: false, feedback: { code: 'INVALID', message: 'Trạng thái bàn chơi không hợp lệ.' } };
    const st = nonogramLineStatus(p, state);
    const bad = st.rows.filter((v) => !v).length + st.cols.filter((v) => !v).length;
    if (bad === 0) return { solved: true };
    return { solved: false, feedback: { code: 'CLUES', message: `Còn ${bad} hàng/cột chưa khớp dãy số.`, count: bad } };
  },
  isPublicData(x): x is NonogramPublic {
    if (!x || typeof x !== 'object') return false;
    const o = x as Record<string, unknown>;
    const n = o.size;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 2 || n > 15) return false;
    if (!validClues(o.rows, n) || !validClues(o.cols, n)) return false;
    const sum = (cl: number[][]) => cl.reduce((s, c) => s + c.reduce((a, b) => a + b, 0), 0);
    return sum(o.rows) === sum(o.cols) && sum(o.rows) > 0;
  },
};

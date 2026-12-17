/**
 * Bộ sinh puzzle Christmas Server Connect (§3.4). Chỉ chạy phía server.
 *
 * 1. Đặt vật cản, đảm bảo vùng còn lại liên thông.
 * 2. Cây khung ngẫu nhiên (DFS backtracker có seed) phủ toàn bộ ô trống.
 * 3. Tìm kiếm cục bộ (thêm 1 cạnh, bỏ 1 cạnh trên chu trình) để số lá = số máy chủ + 1.
 * 4. Nguồn và máy chủ đích đặt ở các lá; lá thừa (nếu còn) bị cắt tỉa thành ô trống.
 * 5. Khóa hướng nguồn/đích theo nghiệm; xáo hướng các ô còn lại.
 * 6. Loại puzzle thắng sẵn, xáo quá ít, hoặc không đạt ngưỡng độ khó (đo bằng solver).
 * 7. Quá số lần thử → dùng kho puzzle dự phòng đã kiểm tra + biến đổi đối xứng + xáo mới.
 */
import { DELTA, DIRS, OPPOSITE, distinctRotations, evaluate, rotateMask, type PuzzleLayout, type Tile, type TileKind } from './engine';
import { createRng, type Rng } from './rng';
import { solve } from './solver';
import { LEVEL_PARAMS, type GenParams } from './levels';
import fallbackPool from './fallback-pool.json';

export interface GeneratedPuzzle {
  layout: PuzzleLayout;
  /** Mặt nạ nghiệm do generator tạo (chỉ lưu server, không gửi client) */
  solutionMasks: number[];
  metrics: PuzzleMetrics;
  source: 'generated' | 'fallback';
  attempts: number;
}

export interface PuzzleMetrics {
  activeCells: number;
  obstacles: number;
  emptyCells: number;
  rotatable: number;
  scrambled: number;
  unresolvedAfterPropagation: number;
  decisions: number;
  waves: number;
  firstWaveResolved: number;
  /** Điểm độ khó tổng hợp dùng để chọn bảng khó nhất trong K ứng viên */
  score: number;
  shapes: Record<string, number>;
}

interface TreeCandidate {
  size: number;
  kinds: TileKind[];
  solution: number[];
}

function neighborOf(size: number, i: number, d: number): number {
  const [dr, dc] = DELTA[d]!;
  const r = Math.floor(i / size) + dr;
  const c = (i % size) + dc;
  if (r < 0 || r >= size || c < 0 || c >= size) return -1;
  return r * size + c;
}

function degreeOf(mask: number): number {
  let n = 0;
  for (const d of DIRS) if (mask & d) n++;
  return n;
}

function dirBetween(size: number, a: number, b: number): number {
  for (const d of DIRS) if (neighborOf(size, a, d) === b) return d;
  throw new Error('cells not adjacent');
}

function treePath(size: number, tree: number[], from: number, to: number): number[] {
  const prev = new Map<number, number>([[from, -1]]);
  const queue = [from];
  while (queue.length) {
    const u = queue.shift()!;
    if (u === to) break;
    for (const d of DIRS) {
      if (!(tree[u]! & d)) continue;
      const v = neighborOf(size, u, d);
      if (v >= 0 && !prev.has(v)) {
        prev.set(v, u);
        queue.push(v);
      }
    }
  }
  const path: number[] = [];
  for (let x: number | undefined = to; x !== undefined && x !== -1; x = prev.get(x)) path.push(x);
  return path.reverse();
}

function buildTree(params: GenParams, rng: Rng): TreeCandidate | null {
  const { size, sinks } = params;
  const total = size * size;
  const [omin, omax] = params.obstacles;
  const obstacleCount = omin + rng.int(omax - omin + 1);
  const blocked = new Array<boolean>(total).fill(false);
  const order = rng.shuffle([...Array(total).keys()]);
  for (let k = 0; k < obstacleCount; k++) blocked[order[k]!] = true;

  const open = [...Array(total).keys()].filter((i) => !blocked[i]);
  if (open.length < sinks + 2) return null;

  // DFS backtracker spanning tree (cũng kiểm tra tính liên thông)
  const tree = new Array<number>(total).fill(0);
  const visited = new Array<boolean>(total).fill(false);
  const start = rng.pick(open);
  const stack = [start];
  visited[start] = true;
  let visitedCount = 1;
  while (stack.length) {
    const u = stack[stack.length - 1]!;
    const options = DIRS.filter((d) => {
      const v = neighborOf(size, u, d);
      return v >= 0 && !blocked[v] && !visited[v];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = rng.pick(options);
    const v = neighborOf(size, u, d);
    tree[u] = tree[u]! | d;
    tree[v] = tree[v]! | OPPOSITE[d]!;
    visited[v] = true;
    visitedCount++;
    stack.push(v);
  }
  if (visitedCount !== open.length) return null; // vật cản chia cắt lưới

  // Tìm kiếm cục bộ để điều chỉnh số lá
  const target = sinks + 1;
  const countLeaves = () => open.reduce((n, i) => n + (degreeOf(tree[i]!) === 1 ? 1 : 0), 0);
  let leaves = countLeaves();
  const nonTreeEdges = (): [number, number][] => {
    const out: [number, number][] = [];
    for (const u of open) {
      for (const d of [E_DIR, S_DIR]) {
        const v = neighborOf(size, u, d);
        if (v >= 0 && !blocked[v] && !(tree[u]! & d)) out.push([u, v]);
      }
    }
    return out;
  };
  for (let iter = 0; iter < params.leafSearchIterations && leaves !== target; iter++) {
    const edges = nonTreeEdges();
    if (edges.length === 0) break;
    const [u, v] = rng.pick(edges);
    const path = treePath(size, tree, u, v);
    if (path.length < 2) continue;
    const k = rng.int(path.length - 1);
    const a = path[k]!;
    const b = path[k + 1]!;
    const deg = new Map<number, number>();
    for (const x of [u, v, a, b]) deg.set(x, degreeOf(tree[x]!));
    const before = [...deg.entries()].reduce((n, [, g]) => n + (g === 1 ? 1 : 0), 0);
    deg.set(u, deg.get(u)! + 1);
    deg.set(v, deg.get(v)! + 1);
    deg.set(a, deg.get(a)! - 1);
    deg.set(b, deg.get(b)! - 1);
    if ([...deg.values()].some((g) => g === 0)) continue;
    const after = [...deg.values()].reduce((n, g) => n + (g === 1 ? 1 : 0), 0);
    const next = leaves - before + after;
    const better = Math.abs(next - target) < Math.abs(leaves - target);
    const neutral = Math.abs(next - target) === Math.abs(leaves - target);
    if (better || (neutral && rng.next() < 0.3)) {
      const duv = dirBetween(size, u, v);
      tree[u] = tree[u]! | duv;
      tree[v] = tree[v]! | OPPOSITE[duv]!;
      const dab = dirBetween(size, a, b);
      tree[a] = tree[a]! & ~dab;
      tree[b] = tree[b]! & ~OPPOSITE[dab]!;
      leaves = next;
    }
  }
  if (leaves < target) return null;

  // Chọn nguồn và máy chủ ở các lá; cắt tỉa lá thừa
  const leafCells = rng.shuffle(open.filter((i) => degreeOf(tree[i]!) === 1));
  const kinds: TileKind[] = new Array<TileKind>(total).fill('pipe');
  for (let i = 0; i < total; i++) if (blocked[i]) kinds[i] = 'block';
  kinds[leafCells[0]!] = 'source';
  for (let s = 1; s <= sinks; s++) kinds[leafCells[s]!] = 'sink';
  const pruneQueue = leafCells.slice(sinks + 1);
  let emptyCount = 0;
  while (pruneQueue.length) {
    const x = pruneQueue.pop()!;
    if (kinds[x] !== 'pipe' || degreeOf(tree[x]!) !== 1) continue;
    const d = DIRS.find((dd) => tree[x]! & dd)!;
    const y = neighborOf(size, x, d);
    tree[x] = 0;
    tree[y] = tree[y]! & ~OPPOSITE[d]!;
    kinds[x] = 'empty';
    emptyCount++;
    if (kinds[y] !== 'pipe') {
      if (degreeOf(tree[y]!) === 0) return null; // đầu cuối bị cô lập
    } else if (degreeOf(tree[y]!) === 1) {
      pruneQueue.push(y);
    }
  }
  if (emptyCount > params.maxEmptyRatio * open.length) return null;
  return { size, kinds, solution: tree };
}

const E_DIR = 2;
const S_DIR = 4;

/** Khóa + xáo hướng từ một cây nghiệm. Kết quả: layout với mặt nạ ban đầu đã xáo. */
function scramble(cand: TreeCandidate, params: GenParams, rng: Rng): { layout: PuzzleLayout; scrambled: number; rotatable: number } | null {
  const { size, kinds, solution } = cand;
  const tiles: Tile[] = kinds.map((k, i) => ({ kind: k, mask: solution[i]!, locked: k === 'source' || k === 'sink' }));
  const pipeIdx = tiles.map((t, i) => (t.kind === 'pipe' && distinctRotations(t.mask) > 1 ? i : -1)).filter((i) => i >= 0);
  const lockCount = Math.round(params.lockedPipeRatio * pipeIdx.length);
  for (const i of rng.shuffle(pipeIdx.slice()).slice(0, lockCount)) tiles[i]!.locked = true;
  const rotatableIdx = pipeIdx.filter((i) => !tiles[i]!.locked);
  for (const i of rotatableIdx) tiles[i]!.mask = rotateMask(solution[i]!, rng.int(4));
  const isScrambled = (i: number) => tiles[i]!.mask !== solution[i];
  const need = Math.ceil(params.minScrambleRatio * rotatableIdx.length);
  let scrambledCount = rotatableIdx.filter(isScrambled).length;
  for (const i of rng.shuffle(rotatableIdx.filter((x) => !isScrambled(x)))) {
    if (scrambledCount >= need) break;
    tiles[i]!.mask = rotateMask(solution[i]!, 1 + rng.int(3));
    if (isScrambled(i)) scrambledCount++;
  }
  if (scrambledCount < need) return null;
  const layout: PuzzleLayout = { size, tiles };
  if (evaluate(layout, tiles.map(() => 0)).solved) return null;
  return { layout, scrambled: scrambledCount, rotatable: rotatableIdx.length };
}

function measure(
  layout: PuzzleLayout,
  scrambled: number,
  rotatable: number,
  params: GenParams,
  onReject?: (r: RejectReason) => void,
): PuzzleMetrics | null {
  const stats = solve(layout, { maxSolutions: 1, maxNodes: 50_000 });
  if (stats.solutions < 1) {
    onReject?.('unsolved');
    return null;
  }
  const active = layout.tiles.filter((t) => t.kind === 'source' || t.kind === 'sink' || t.kind === 'pipe');
  const shapes: Record<string, number> = { end: 0, straight: 0, corner: 0, tee: 0, cross: 0 };
  for (const t of active) {
    const deg = degreeOf(t.mask);
    const key = deg === 1 ? 'end' : deg === 3 ? 'tee' : deg === 4 ? 'cross' : t.mask === 5 || t.mask === 10 ? 'straight' : 'corner';
    shapes[key] = (shapes[key] ?? 0) + 1;
  }
  const metrics: PuzzleMetrics = {
    activeCells: active.length,
    obstacles: layout.tiles.filter((t) => t.kind === 'block').length,
    emptyCells: layout.tiles.filter((t) => t.kind === 'empty').length,
    rotatable,
    scrambled,
    unresolvedAfterPropagation: stats.unresolvedAfterPropagation,
    decisions: stats.decisions,
    waves: stats.waves,
    firstWaveResolved: stats.firstWaveResolved,
    score: 0,
    shapes,
  };
  const obviousRatio = rotatable > 0 ? stats.firstWaveResolved / rotatable : 1;
  metrics.score = stats.waves * 100 + Math.round((1 - obviousRatio) * 200) + stats.decisions * 150 + rotatable;
  if (stats.waves < params.minWaves) {
    onReject?.('shallow');
    return null;
  }
  if (obviousRatio > params.maxFirstWaveRatio) {
    onReject?.('obvious');
    return null;
  }
  return metrics;
}

export type RejectReason = 'tree' | 'scramble' | 'unsolved' | 'shallow' | 'obvious';

export function generatePuzzle(level: number, seed: string, onReject?: (r: RejectReason) => void): GeneratedPuzzle {
  const params = LEVEL_PARAMS[level];
  if (!params) throw new Error(`Unknown level ${level}`);
  return generateWithParams(level, params, seed, onReject);
}

export function generateWithParams(level: number, params: GenParams, seed: string, onReject?: (r: RejectReason) => void): GeneratedPuzzle {
  const rng = createRng(`${seed}:L${level}`);
  let best: GeneratedPuzzle | null = null;
  let found = 0;
  for (let attempt = 1; attempt <= params.maxAttempts && found < params.candidates; attempt++) {
    const cand = buildTree(params, rng);
    if (!cand) {
      onReject?.('tree');
      continue;
    }
    const sc = scramble(cand, params, rng);
    if (!sc) {
      onReject?.('scramble');
      continue;
    }
    const metrics = measure(sc.layout, sc.scrambled, sc.rotatable, params, onReject);
    if (!metrics) continue;
    found++;
    if (!best || metrics.score > best.metrics.score) {
      best = { layout: sc.layout, solutionMasks: cand.solution, metrics, source: 'generated', attempts: attempt };
    }
  }
  return best ?? fromFallbackPool(level, params, rng);
}

// ---------- Kho dự phòng ----------

export interface PoolEntry {
  kinds: string; // mỗi ký tự: S T P B E
  solution: string; // mỗi ký tự: hex 0..f
}
const KIND_FROM_CHAR: Record<string, TileKind> = { S: 'source', T: 'sink', P: 'pipe', B: 'block', E: 'empty' };
const CHAR_FROM_KIND: Record<TileKind, string> = { source: 'S', sink: 'T', pipe: 'P', block: 'B', empty: 'E' };

export function toPoolEntry(cand: { kinds: TileKind[]; solution: number[] }): PoolEntry {
  return { kinds: cand.kinds.map((k) => CHAR_FROM_KIND[k]).join(''), solution: cand.solution.map((m) => m.toString(16)).join('') };
}

/** Biến đổi đối xứng (8 phép của nhóm dihedral) một cây nghiệm */
export function transformCandidate(cand: TreeCandidate, t: number): TreeCandidate {
  const n = cand.size;
  const kinds = new Array<TileKind>(n * n);
  const solution = new Array<number>(n * n);
  const rot = t % 4;
  const flip = t >= 4;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      let rr = r;
      let cc = flip ? n - 1 - c : c;
      let m = cand.solution[r * n + c]!;
      if (flip) m = (m & (1 | 4)) | ((m & 2) << 2) | ((m & 8) >> 2);
      for (let k = 0; k < rot; k++) {
        [rr, cc] = [cc, n - 1 - rr];
        m = rotateMask(m, 1);
      }
      kinds[rr * n + cc] = cand.kinds[r * n + c]!;
      solution[rr * n + cc] = m;
    }
  }
  return { size: n, kinds, solution };
}

function fromFallbackPool(level: number, params: GenParams, rng: Rng): GeneratedPuzzle {
  const pool = (fallbackPool as Record<string, PoolEntry[]>)[String(level)] ?? [];
  if (pool.length === 0) throw new Error(`Fallback pool empty for level ${level}`);
  for (let attempt = 1; attempt <= 50; attempt++) {
    const entry = rng.pick(pool);
    const base: TreeCandidate = {
      size: params.size,
      kinds: [...entry.kinds].map((ch) => KIND_FROM_CHAR[ch]!),
      solution: [...entry.solution].map((h) => parseInt(h, 16)),
    };
    const cand = transformCandidate(base, rng.int(8));
    const sc = scramble(cand, params, rng);
    if (!sc) continue;
    const metrics = measure(sc.layout, sc.scrambled, sc.rotatable, { ...params, minWaves: 0, maxFirstWaveRatio: 1 });
    if (!metrics) continue;
    return { layout: sc.layout, solutionMasks: cand.solution, metrics, source: 'fallback', attempts: params.maxAttempts + attempt };
  }
  throw new Error(`Could not build puzzle for level ${level}`);
}

/** Dùng bởi script tạo kho dự phòng */
export function generatePoolCandidate(level: number, seed: string): PoolEntry | null {
  const params = LEVEL_PARAMS[level]!;
  const rng = createRng(seed);
  let best: { entry: PoolEntry; score: number } | null = null;
  let found = 0;
  for (let attempt = 0; attempt < params.maxAttempts && found < params.candidates; attempt++) {
    const cand = buildTree(params, rng);
    if (!cand) continue;
    const sc = scramble(cand, params, rng);
    if (!sc) continue;
    const m = measure(sc.layout, sc.scrambled, sc.rotatable, params);
    if (!m) continue;
    found++;
    if (!best || m.score > best.score) best = { entry: toPoolEntry(cand), score: m.score };
  }
  return best?.entry ?? null;
}

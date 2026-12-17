/**
 * Christmas Server Connect — engine thuần TypeScript, dùng chung client và server.
 * Luật (§3.2): lưới N×N, cổng N=1 E=2 S=4 W=8. Xoay 90° theo chiều kim đồng hồ.
 * Thắng khi: mọi ô hoạt động (nguồn/đích/đường truyền) đều nối về nguồn, không cổng hở,
 * không nhánh cô lập, không vòng lặp (đồ thị là một cây). Mọi nghiệm thỏa luật đều được chấp nhận.
 */

export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;
export const DIRS = [N, E, S, W] as const;
export type Dir = (typeof DIRS)[number];

export type TileKind = 'source' | 'sink' | 'pipe' | 'block' | 'empty';

export interface Tile {
  kind: TileKind;
  /** Mặt nạ cổng ở trạng thái ban đầu (rotation = 0) */
  mask: number;
  /** Ô khóa hướng: không được xoay */
  locked: boolean;
}

export interface PuzzleLayout {
  size: number;
  tiles: Tile[]; // row-major, length size*size
}

export const OPPOSITE: Record<number, number> = { [N]: S, [E]: W, [S]: N, [W]: E };
export const DELTA: Record<number, [number, number]> = { [N]: [-1, 0], [E]: [0, 1], [S]: [1, 0], [W]: [0, -1] };

/** Xoay mặt nạ 90° theo chiều kim đồng hồ `times` lần */
export function rotateMask(mask: number, times: number): number {
  let m = mask & 15;
  const t = ((times % 4) + 4) % 4;
  for (let i = 0; i < t; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
}

export function popcount(mask: number): number {
  let c = 0;
  for (const d of DIRS) if (mask & d) c++;
  return c;
}

export function isActive(kind: TileKind): boolean {
  return kind === 'source' || kind === 'sink' || kind === 'pipe';
}

/** Số hướng khác nhau mà một mặt nạ có thể có khi xoay (1, 2 hoặc 4) */
export function distinctRotations(mask: number): number {
  const seen = new Set<number>();
  for (let r = 0; r < 4; r++) seen.add(rotateMask(mask, r));
  return seen.size;
}

export type ShapeName = 'end' | 'straight' | 'corner' | 'tee' | 'cross' | 'none';
export function shapeOf(mask: number): ShapeName {
  const c = popcount(mask);
  if (c === 0) return 'none';
  if (c === 1) return 'end';
  if (c === 3) return 'tee';
  if (c === 4) return 'cross';
  return mask === (N | S) || mask === (E | W) ? 'straight' : 'corner';
}

export interface OpenPort {
  index: number;
  dir: Dir;
}

export interface EvaluateResult {
  solved: boolean;
  powered: boolean[];
  openPorts: OpenPort[];
  totalSinks: number;
  connectedSinks: number;
  activeCount: number;
  poweredCount: number;
  hasLoop: boolean;
}

export function effectiveMasks(layout: PuzzleLayout, rotations: readonly number[]): number[] {
  return layout.tiles.map((t, i) => (isActive(t.kind) ? rotateMask(t.mask, rotations[i] ?? 0) : 0));
}

/** Đánh giá trạng thái bảng. Dùng cho hiển thị client và kiểm tra thắng ở server. */
export function evaluate(layout: PuzzleLayout, rotations: readonly number[]): EvaluateResult {
  return evaluateMasks(layout, effectiveMasks(layout, rotations));
}

/** Đánh giá theo mặt nạ hiệu lực của từng ô (đã áp dụng xoay) */
export function evaluateMasks(layout: PuzzleLayout, masks: readonly number[]): EvaluateResult {
  const { size, tiles } = layout;
  const openPorts: OpenPort[] = [];
  const adj: number[][] = tiles.map(() => []);
  let sourceIndex = -1;
  let totalSinks = 0;
  let activeCount = 0;

  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i]!;
    if (!isActive(t.kind)) continue;
    activeCount++;
    if (t.kind === 'source') sourceIndex = i;
    if (t.kind === 'sink') totalSinks++;
    const r = Math.floor(i / size);
    const c = i % size;
    for (const d of DIRS) {
      if (!(masks[i]! & d)) continue;
      const [dr, dc] = DELTA[d]!;
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) {
        openPorts.push({ index: i, dir: d });
        continue;
      }
      const j = nr * size + nc;
      const nt = tiles[j]!;
      if (!isActive(nt.kind) || !(masks[j]! & OPPOSITE[d]!)) {
        openPorts.push({ index: i, dir: d });
        continue;
      }
      adj[i]!.push(j);
    }
  }

  const powered = tiles.map(() => false);
  let hasLoop = false;
  let poweredCount = 0;
  let edgeEnds = 0;
  if (sourceIndex >= 0) {
    const stack = [sourceIndex];
    powered[sourceIndex] = true;
    while (stack.length) {
      const u = stack.pop()!;
      poweredCount++;
      edgeEnds += adj[u]!.length;
      for (const v of adj[u]!) {
        if (!powered[v]) {
          powered[v] = true;
          stack.push(v);
        }
      }
    }
    // Thành phần chứa nguồn là cây khi số cạnh = số đỉnh - 1
    hasLoop = edgeEnds / 2 > poweredCount - 1;
  }

  let connectedSinks = 0;
  for (let i = 0; i < tiles.length; i++) if (tiles[i]!.kind === 'sink' && powered[i]) connectedSinks++;

  // Vòng lặp ở thành phần không nối nguồn cũng không hợp lệ, nhưng khi đó poweredCount < activeCount nên đã không thắng.
  const solved =
    sourceIndex >= 0 && openPorts.length === 0 && !hasLoop && poweredCount === activeCount && connectedSinks === totalSinks;

  return { solved, powered, openPorts, totalSinks, connectedSinks, activeCount, poweredCount, hasLoop };
}

export type SubmissionCheck =
  | { ok: true; solved: boolean; result: EvaluateResult }
  | { ok: false; reason: 'BAD_LENGTH' | 'BAD_VALUE' | 'LOCKED_TILE_ROTATED' };

/** Kiểm tra dữ liệu nộp từ client: độ dài, giá trị 0..3, ô khóa không xoay, rồi đánh giá đồ thị. */
export function checkSubmission(layout: PuzzleLayout, rotations: unknown): SubmissionCheck {
  if (!Array.isArray(rotations) || rotations.length !== layout.tiles.length) return { ok: false, reason: 'BAD_LENGTH' };
  for (let i = 0; i < rotations.length; i++) {
    const r = rotations[i];
    if (typeof r !== 'number' || !Number.isInteger(r) || r < 0 || r > 3) return { ok: false, reason: 'BAD_VALUE' };
    const t = layout.tiles[i]!;
    if ((t.locked || !isActive(t.kind)) && r !== 0) return { ok: false, reason: 'LOCKED_TILE_ROTATED' };
  }
  const result = evaluate(layout, rotations as number[]);
  return { ok: true, solved: result.solved, result };
}

/** Dạng công khai gửi cho client — không chứa seed hay lời giải */
export interface PublicTile {
  k: 'S' | 'T' | 'P' | 'B' | 'E';
  m: number;
  l: 0 | 1;
}
const KIND_CODE: Record<TileKind, PublicTile['k']> = { source: 'S', sink: 'T', pipe: 'P', block: 'B', empty: 'E' };
const CODE_KIND: Record<PublicTile['k'], TileKind> = { S: 'source', T: 'sink', P: 'pipe', B: 'block', E: 'empty' };

export function toPublicTiles(layout: PuzzleLayout): PublicTile[] {
  return layout.tiles.map((t) => ({ k: KIND_CODE[t.kind], m: t.mask, l: t.locked ? 1 : 0 }));
}

export function fromPublicTiles(size: number, tiles: PublicTile[]): PuzzleLayout {
  return { size, tiles: tiles.map((t) => ({ kind: CODE_KIND[t.k], mask: t.m, locked: t.l === 1 })) };
}

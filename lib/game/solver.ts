/**
 * Solver dùng để (1) chứng minh puzzle có nghiệm trong test, (2) đo độ khó khi sinh puzzle.
 * Chỉ chạy phía server / test. Không gửi kết quả solver cho client.
 *
 * Kỹ thuật: miền giá trị (các hướng khác nhau) cho mỗi ô + lan truyền ràng buộc cổng giữa
 * hai ô kề nhau (arc consistency) + luật "hai đầu cụt không nối nhau" + tìm kiếm quay lui.
 * Nghiệm cuối cùng được kiểm tra bằng chính `evaluateMasks` của engine.
 */
import { DELTA, DIRS, OPPOSITE, evaluateMasks, isActive, popcount, rotateMask, type PuzzleLayout } from './engine';

type Domains = number[][];

function initialDomains(layout: PuzzleLayout): Domains {
  return layout.tiles.map((t) => {
    if (!isActive(t.kind)) return [0];
    if (t.locked) return [t.mask];
    const set = new Set<number>();
    for (let r = 0; r < 4; r++) set.add(rotateMask(t.mask, r));
    return [...set];
  });
}

function neighbor(size: number, i: number, d: number): number {
  const [dr, dc] = DELTA[d]!;
  const r = Math.floor(i / size) + dr;
  const c = (i % size) + dc;
  if (r < 0 || r >= size || c < 0 || c >= size) return -1;
  return r * size + c;
}

/** Lan truyền ràng buộc. Trả về false nếu mâu thuẫn. Biến đổi `dom` tại chỗ. */
function propagate(layout: PuzzleLayout, dom: Domains, queue: number[]): boolean {
  const { size, tiles } = layout;
  const activeTotal = tiles.filter((t) => isActive(t.kind)).length;
  const inQueue = new Uint8Array(tiles.length);
  for (const q of queue) inQueue[q] = 1;
  while (queue.length) {
    const i = queue.pop()!;
    inQueue[i] = 0;
    if (!isActive(tiles[i]!.kind)) continue;
    const before = dom[i]!.length;
    if (!filterCell(layout, dom, i, activeTotal)) return false;
    if (dom[i]!.length !== before) {
      for (const d of DIRS) {
        const j = neighbor(size, i, d);
        if (j >= 0 && !inQueue[j]) {
          inQueue[j] = 1;
          queue.push(j);
        }
      }
    }
  }
  return true;
}

/** Lọc miền của một ô theo các ô kề. Trả về false nếu miền rỗng. */
function filterCell(layout: PuzzleLayout, dom: Domains, i: number, activeTotalIn?: number): boolean {
  const { size, tiles } = layout;
  if (!isActive(tiles[i]!.kind)) return true;
  const activeTotal = activeTotalIn ?? tiles.filter((t) => isActive(t.kind)).length;
  {
    const filtered = dom[i]!.filter((m) => {
      for (const d of DIRS) {
        const j = neighbor(size, i, d);
        const has = (m & d) !== 0;
        if (j < 0 || !isActive(tiles[j]!.kind)) {
          if (has) return false;
          continue;
        }
        const opp = OPPOSITE[d]!;
        const dj = dom[j]!;
        if (has) {
          if (!dj.some((x) => (x & opp) !== 0)) return false;
          // Hai đầu cụt nối nhau tạo nhánh cô lập (trừ khi bảng chỉ có 2 ô)
          if (activeTotal > 2 && popcount(m) === 1 && dj.every((x) => popcount(x) === 1)) return false;
        } else if (!dj.some((x) => (x & opp) === 0)) {
          return false;
        }
      }
      return true;
    });
    if (filtered.length === 0) return false;
    dom[i] = filtered;
  }
  return true;
}

/** Lan truyền theo từng vòng đồng bộ: mỗi vòng chỉ dùng thông tin của vòng trước. */
export function deductionProfile(layout: PuzzleLayout): { waves: number; firstWaveResolved: number } {
  const dom = initialDomains(layout);
  const activeTotal = layout.tiles.filter((t) => isActive(t.kind)).length;
  let firstWaveResolved = 0;
  const finish = (waves: number) => ({ waves, firstWaveResolved });
  for (let waves = 0; waves < 500; waves++) {
    const next: Domains = [];
    let changed = false;
    for (let i = 0; i < dom.length; i++) {
      const saved = dom[i]!;
      if (!filterCell(layout, dom, i, activeTotal)) return finish(waves);
      next[i] = dom[i]!;
      if (dom[i]!.length !== saved.length) changed = true;
      dom[i] = saved;
    }
    if (!changed) return finish(waves);
    if (waves === 0) {
      firstWaveResolved = next.filter((d, i) => isActive(layout.tiles[i]!.kind) && !layout.tiles[i]!.locked && d.length === 1).length;
    }
    for (let i = 0; i < dom.length; i++) dom[i] = next[i]!;
  }
  return finish(500);
}

export interface SolveStats {
  solutions: number;
  /** Nghiệm đầu tiên tìm được (mặt nạ hiệu lực) */
  firstSolution: number[] | null;
  /** Số ô hoạt động có thể xoay */
  rotatable: number;
  /** Số ô hoạt động vẫn chưa xác định sau lan truyền ban đầu (đo độ mơ hồ) */
  unresolvedAfterPropagation: number;
  /** Số lần phải đoán (nút rẽ nhánh) để tìm nghiệm đầu tiên */
  decisions: number;
  /** Số vòng suy luận nối tiếp (đồng bộ) cần để đạt điểm cố định — đo độ dài chuỗi suy luận */
  waves: number;
  /** Số ô xoay được suy ra ngay ở vòng đầu ("nhìn là biết") */
  firstWaveResolved: number;
  nodes: number;
  aborted: boolean;
}

export function solve(layout: PuzzleLayout, opts: { maxSolutions?: number; maxNodes?: number } = {}): SolveStats {
  const maxSolutions = opts.maxSolutions ?? 2;
  const maxNodes = opts.maxNodes ?? 200_000;
  const dom = initialDomains(layout);
  const stats: SolveStats = {
    solutions: 0,
    firstSolution: null,
    rotatable: layout.tiles.filter((t, i) => isActive(t.kind) && !t.locked && dom[i]!.length > 1).length,
    unresolvedAfterPropagation: 0,
    decisions: 0,
    waves: 0,
    firstWaveResolved: 0,
    nodes: 0,
    aborted: false,
  };
  const prof = deductionProfile(layout);
  stats.waves = prof.waves;
  stats.firstWaveResolved = prof.firstWaveResolved;
  const all = layout.tiles.map((_, i) => i);
  if (!propagate(layout, dom, all)) return stats;
  stats.unresolvedAfterPropagation = dom.filter((d, i) => isActive(layout.tiles[i]!.kind) && d.length > 1).length;

  let decisionsAtFirst = -1;
  let decisions = 0;
  const search = (d: Domains): void => {
    if (stats.solutions >= maxSolutions || stats.aborted) return;
    stats.nodes++;
    if (stats.nodes > maxNodes) {
      stats.aborted = true;
      return;
    }
    let best = -1;
    for (let i = 0; i < d.length; i++) {
      const len = d[i]!.length;
      if (len > 1 && (best < 0 || len < d[best]!.length)) best = i;
    }
    if (best < 0) {
      const masks = d.map((x) => x[0]!);
      if (evaluateMasks(layout, masks).solved) {
        stats.solutions++;
        if (!stats.firstSolution) {
          stats.firstSolution = masks;
          decisionsAtFirst = decisions;
        }
      }
      return;
    }
    decisions++;
    for (const m of d[best]!) {
      const copy = d.map((x) => x.slice());
      copy[best] = [m];
      if (propagate(layout, copy, [best])) search(copy);
      if (stats.solutions >= maxSolutions || stats.aborted) return;
    }
  };
  search(dom);
  stats.decisions = decisionsAtFirst < 0 ? decisions : decisionsAtFirst;
  return stats;
}

/** Từ mặt nạ nghiệm, tính số lần xoay cần thiết cho từng ô (để test hoặc công cụ dev) */
export function rotationsForMasks(layout: PuzzleLayout, masks: number[]): number[] {
  return layout.tiles.map((t, i) => {
    if (!isActive(t.kind) || t.locked) return 0;
    for (let r = 0; r < 4; r++) if (rotateMask(t.mask, r) === masks[i]) return r;
    throw new Error('mask not reachable by rotation');
  });
}

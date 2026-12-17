import { describe, expect, it } from 'vitest';
import { E, N, S, W, checkSubmission, evaluate, rotateMask, type PuzzleLayout, type Tile } from '@/lib/game/engine';

const t = (kind: Tile['kind'], mask: number, locked = false): Tile => ({ kind, mask, locked });
const B = t('block', 0);

// 3x3: nguồn (0,0) -> ống ngang -> góc xuống -> đích (2,2)
//  S─ ─┐ B
//  B  B │
//  B  B T
function simple(): PuzzleLayout {
  return {
    size: 3,
    tiles: [t('source', E, true), t('pipe', E | W), t('pipe', S | W), B, B, t('pipe', N | S), B, B, t('sink', N, true)],
  };
}

describe('rotateMask', () => {
  it('xoay theo chiều kim đồng hồ N→E→S→W', () => {
    expect(rotateMask(N, 1)).toBe(E);
    expect(rotateMask(E, 1)).toBe(S);
    expect(rotateMask(W, 1)).toBe(N);
    expect(rotateMask(N | E, 1)).toBe(E | S);
    expect(rotateMask(N | E | S | W, 3)).toBe(15);
    expect(rotateMask(N | S, 2)).toBe(N | S);
  });
});

describe('evaluate / checkSubmission', () => {
  it('nhận diện bảng đã thắng', () => {
    const r = evaluate(simple(), Array(9).fill(0));
    expect(r.solved).toBe(true);
    expect(r.connectedSinks).toBe(1);
    expect(r.openPorts).toHaveLength(0);
  });

  it('GAME-03: sink không nối / cổng hở → không thắng', () => {
    const rot = Array(9).fill(0);
    rot[2] = 1; // góc S|W -> W|N : hở cổng N ra ngoài lưới, không nối xuống
    const r = evaluate(simple(), rot);
    expect(r.solved).toBe(false);
    expect(r.connectedSinks).toBe(0);
    expect(r.openPorts.length).toBeGreaterThan(0);
  });

  it('GAME-04: vòng lặp → không thắng', () => {
    // 2x2 toàn góc tạo vòng, có nguồn
    const layout: PuzzleLayout = { size: 2, tiles: [t('source', E | S, true), t('pipe', S | W), t('pipe', N | E), t('sink', N | W, true)] };
    const r = evaluate(layout, [0, 0, 0, 0]);
    expect(r.openPorts).toHaveLength(0);
    expect(r.hasLoop).toBe(true);
    expect(r.solved).toBe(false);
  });

  it('GAME-04: nhánh cô lập (không nối nguồn) → không thắng', () => {
    // 2 hàng: hàng trên nguồn-đích nối nhau; hàng dưới hai ô nối nhau nhưng cô lập
    const layout: PuzzleLayout = { size: 2, tiles: [t('source', E, true), t('sink', W, true), t('pipe', E), t('pipe', W)] };
    const r = evaluate(layout, [0, 0, 0, 0]);
    expect(r.openPorts).toHaveLength(0);
    expect(r.poweredCount).toBe(2);
    expect(r.solved).toBe(false);
  });

  it('GAME-05: xoay ô khóa, giá trị sai, độ dài sai → từ chối', () => {
    expect(checkSubmission(simple(), [1, 0, 0, 0, 0, 0, 0, 0, 0])).toEqual({ ok: false, reason: 'LOCKED_TILE_ROTATED' });
    expect(checkSubmission(simple(), [0, 0, 0, 1, 0, 0, 0, 0, 0])).toEqual({ ok: false, reason: 'LOCKED_TILE_ROTATED' });
    expect(checkSubmission(simple(), [0, 4, 0, 0, 0, 0, 0, 0, 0])).toEqual({ ok: false, reason: 'BAD_VALUE' });
    expect(checkSubmission(simple(), [0, 0.5, 0, 0, 0, 0, 0, 0, 0])).toEqual({ ok: false, reason: 'BAD_VALUE' });
    expect(checkSubmission(simple(), [0, 0])).toEqual({ ok: false, reason: 'BAD_LENGTH' });
    expect(checkSubmission(simple(), 'x')).toEqual({ ok: false, reason: 'BAD_LENGTH' });
    expect(checkSubmission(simple(), [0, '1', 0, 0, 0, 0, 0, 0, 0])).toEqual({ ok: false, reason: 'BAD_VALUE' });
  });

  it('GAME-06: chấp nhận nghiệm hợp lệ khác nghiệm gốc (đường thẳng đối xứng)', () => {
    const rot = Array(9).fill(0);
    rot[1] = 2; // ống ngang xoay 180° vẫn là ống ngang
    rot[5] = 2;
    expect(checkSubmission(simple(), rot)).toMatchObject({ ok: true, solved: true });
  });

  it('cổng trỏ vào vật cản hoặc ra ngoài lưới là cổng hở', () => {
    const layout: PuzzleLayout = { size: 2, tiles: [t('source', E, true), t('sink', W | S, true), B, B] };
    const r = evaluate(layout, [0, 0, 0, 0]);
    expect(r.solved).toBe(false);
    expect(r.openPorts).toEqual([{ index: 1, dir: S }]);
  });
});

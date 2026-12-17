import { describe, expect, it } from 'vitest';
import { LEVELS } from '@/lib/campaign/definition';
import { ENGINES, getEngine, stateInDomain, type ChallengeSpec, type GridPublic, type LightsPublic, type NonogramPublic } from '@/lib/game/engines';
import { applyPresses, lightsEngine } from '@/lib/game/engines/lights';
import { countGridSolutions, gridEngine } from '@/lib/game/engines/grid';
import { nonogramEngine, nonogramLineSolve, cluesOf } from '@/lib/game/engines/nonogram';

const SAMPLES = 100;

const specs = LEVELS.flatMap((l) =>
  l.challenges
    .filter((c) => c.engine === 'lights' || c.engine === 'grid' || c.engine === 'nonogram')
    .map((c) => ({ label: `L${l.level}.${c.stage} ${c.engine}/${c.variant} ${c.size}x${c.size}`, spec: { engine: c.engine, variant: c.variant, size: c.size, params: c.params } satisfies ChallengeSpec })),
);

function p95(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] ?? 0;
}

describe('registry', () => {
  it('có đủ 4 engine', () => {
    expect(Object.keys(ENGINES).sort()).toEqual(['circuit', 'grid', 'lights', 'nonogram']);
    expect(getEngine('lights')).toBe(lightsEngine);
  });
});

describe.each(specs)('$label', ({ label, spec }) => {
  it(`sinh ${SAMPLES} đề hợp lệ, có lời giải (duy nhất với grid/nonogram), xác định theo seed`, () => {
    const engine = getEngine(spec.engine);
    const times: number[] = [];
    const ratios: number[] = [];
    for (let k = 0; k < SAMPLES; k++) {
      const seed = `test-seed-${k}`;
      const t0 = performance.now();
      const g = engine.generate(spec, seed);
      times.push(performance.now() - t0);
      const pub: unknown = g.publicData;
      expect(engine.isPublicData(pub)).toBe(true);
      expect(engine.isPublicData(JSON.parse(JSON.stringify(pub)))).toBe(true);
      const init = engine.initialState(pub);
      const dom = engine.stateDomain(pub);
      expect(stateInDomain(init, dom)).toBe(true);
      expect(engine.check(pub, init).solved).toBe(false);
      expect(stateInDomain(g.solution, dom)).toBe(true);
      expect(engine.check(pub, g.solution)).toEqual({ solved: true });
      if (spec.engine === 'grid') {
        expect(countGridSolutions(pub as GridPublic)).toBe(1);
        ratios.push(Number(g.metrics.givenRatio));
      }
      if (spec.engine === 'nonogram') {
        const solved = nonogramLineSolve(pub as NonogramPublic);
        expect(solved?.grid).toEqual(g.solution);
      }
    }
    const again = engine.generate(spec, 'test-seed-7');
    expect(engine.generate(spec, 'test-seed-7')).toEqual(again);
    const worst = p95(times);
    const ratioInfo = ratios.length
      ? ` | givenRatio đạt được: TB ${(ratios.reduce((a, b) => a + b, 0) / ratios.length).toFixed(3)}, min ${Math.min(...ratios).toFixed(3)}, max ${Math.max(...ratios).toFixed(3)} (mục tiêu ${spec.params.givenRatio})`
      : '';
    console.log(`[engines] ${label}: p95=${worst.toFixed(1)}ms max=${Math.max(...times).toFixed(1)}ms${ratioInfo}`);
    expect(worst).toBeLessThan(1000);
  });
});

describe('lights', () => {
  const base: Omit<LightsPublic, 'initial'> = { size: 5, variant: 'plus', modulus: 2 };
  // Một vector thuộc "nhân" của Lights Out 5×5: bấm các ô này không đổi bàn
  const kernel = [0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0];

  it('nhân 5×5 không làm đổi bàn ⇒ check() chấp nhận lời giải khác lời giải của generator', () => {
    expect(applyPresses(base, new Array(25).fill(0), kernel).every((v) => v === 0)).toBe(true);
    const g = lightsEngine.generate({ engine: 'lights', variant: 'plus', size: 5, params: { minPresses: 8, maxPresses: 10 } }, 'alt');
    const alt = g.solution.map((v, i) => (v + kernel[i]!) % 2);
    expect(alt).not.toEqual(g.solution);
    expect(lightsEngine.check(g.publicData, alt).solved).toBe(true);
  });

  it('ring3: lời giải là số lần bấm bù mod 3; bấm sai không thắng', () => {
    const g = lightsEngine.generate({ engine: 'lights', variant: 'ring3', size: 4, params: { minPresses: 6, maxPresses: 8 } }, 'r3');
    expect(g.publicData.modulus).toBe(3);
    expect(lightsEngine.stateDomain(g.publicData)).toEqual({ length: 16, min: 0, max: 2 });
    const wrong = g.solution.slice();
    wrong[0] = (wrong[0]! + 1) % 3;
    const res = lightsEngine.check(g.publicData, wrong);
    expect(res.solved).toBe(false);
    expect(res.feedback?.code).toBe('LIGHTS_ON');
  });

  it('cross: bấm ô góc chỉ ảnh hưởng ô đó + 1 ô chéo', () => {
    const p = { size: 3, variant: 'cross' as const, modulus: 2 };
    expect(applyPresses(p, new Array(9).fill(0), [1, 0, 0, 0, 0, 0, 0, 0, 0])).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 0]);
  });

  it('isPublicData chặn dữ liệu sai', () => {
    expect(lightsEngine.isPublicData({ size: 3, variant: 'plus', modulus: 3, initial: new Array(9).fill(0) })).toBe(false);
    expect(lightsEngine.isPublicData({ size: 3, variant: 'plus', modulus: 2, initial: new Array(8).fill(0) })).toBe(false);
    expect(lightsEngine.isPublicData({ size: 3, variant: 'zzz', modulus: 2, initial: new Array(9).fill(0) })).toBe(false);
    expect(lightsEngine.isPublicData({ size: 3, variant: 'plus', modulus: 2, initial: [...new Array(8).fill(0), 2] })).toBe(false);
    expect(lightsEngine.isPublicData(null)).toBe(false);
  });
});

describe('grid', () => {
  const takuzuOk = [
    [0, 0, 1, 1],
    [1, 1, 0, 0],
    [0, 1, 1, 0],
    [1, 0, 0, 1],
  ]
    .flat()
    .map((b) => b + 1);
  const takuzuPub: GridPublic = { size: 4, variant: 'binary', givens: new Array(16).fill(0) };

  it('binary: chấp nhận mọi lưới thỏa luật; bắt trùng hàng, 3 liền nhau, lệch số lượng', () => {
    expect(gridEngine.check(takuzuPub, takuzuOk).solved).toBe(true);
    const dup = [0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0].map((b) => b + 1);
    expect(gridEngine.check(takuzuPub, dup).feedback?.code).toBe('DUP_LINE');
    const triple = takuzuOk.slice();
    triple[0] = 2; // hàng 0 thành 1 0 1 1 → vẫn cân? không: 3 bit 1 ⇒ lệch
    expect(gridEngine.check(takuzuPub, triple).solved).toBe(false);
    const empty = takuzuOk.slice();
    empty[5] = 0;
    expect(gridEngine.check(takuzuPub, empty).feedback).toMatchObject({ code: 'EMPTY', count: 1 });
  });

  it('latin: chấp nhận lời giải khác đáp án generator khi đề không có gợi ý', () => {
    const p: GridPublic = { size: 4, variant: 'latin', givens: new Array(16).fill(0) };
    const a = [1, 2, 3, 4, 2, 1, 4, 3, 3, 4, 1, 2, 4, 3, 2, 1];
    const b = [4, 3, 2, 1, 3, 4, 1, 2, 2, 1, 4, 3, 1, 2, 3, 4];
    expect(gridEngine.check(p, a).solved).toBe(true);
    expect(gridEngine.check(p, b).solved).toBe(true);
    const bad = a.slice();
    bad[1] = 1;
    expect(gridEngine.check(p, bad).feedback?.code).toBe('DUPLICATE');
    expect(countGridSolutions(p)).toBe(2);
  });

  it('từ chối state sửa ô gợi ý', () => {
    const g = gridEngine.generate({ engine: 'grid', variant: 'latin', size: 5, params: { givenRatio: 0.3 } }, 'giv');
    const i = g.publicData.givens.findIndex((v) => v !== 0);
    expect(i).toBeGreaterThanOrEqual(0);
    const s = g.solution.slice();
    s[i] = (s[i]! % 5) + 1;
    expect(gridEngine.check(g.publicData, s).feedback?.code).toBe('GIVEN_CHANGED');
  });

  it('futoshiki: vi phạm dấu so sánh bị từ chối', () => {
    const p: GridPublic = { size: 3, variant: 'futoshiki', givens: new Array(9).fill(0), relations: [{ a: 0, b: 1, op: '<' }] };
    expect(gridEngine.check(p, [1, 2, 3, 2, 3, 1, 3, 1, 2]).solved).toBe(true);
    expect(gridEngine.check(p, [2, 1, 3, 1, 3, 2, 3, 2, 1]).feedback?.code).toBe('RELATION');
    const g = gridEngine.generate({ engine: 'grid', variant: 'futoshiki', size: 5, params: { givenRatio: 0.08, relationRatio: 0.35 } }, 'fut');
    expect(g.publicData.relations?.length).toBeGreaterThan(0);
    for (const r of g.publicData.relations ?? []) expect(g.solution[r.a]!).toBeLessThan(g.solution[r.b]!);
  });

  it('stateDomain chặn sai độ dài / ngoài miền', () => {
    const d = gridEngine.stateDomain(takuzuPub);
    expect(d).toEqual({ length: 16, min: 0, max: 2 });
    expect(stateInDomain(takuzuOk.slice(0, 15), d)).toBe(false);
    expect(stateInDomain([...takuzuOk.slice(0, 15), 3], d)).toBe(false);
    expect(stateInDomain([...takuzuOk.slice(0, 15), 1.5], d)).toBe(false);
    expect(gridEngine.check(takuzuPub, [...takuzuOk.slice(0, 15), 3]).solved).toBe(false);
  });

  it('isPublicData chặn dữ liệu sai', () => {
    expect(gridEngine.isPublicData({ size: 5, variant: 'binary', givens: new Array(25).fill(0) })).toBe(false); // binary phải chẵn
    expect(gridEngine.isPublicData({ size: 4, variant: 'latin', givens: [...new Array(15).fill(0), 5] })).toBe(false);
    expect(gridEngine.isPublicData({ size: 4, variant: 'futoshiki', givens: new Array(16).fill(0) })).toBe(false); // thiếu relations
    expect(gridEngine.isPublicData({ size: 4, variant: 'futoshiki', givens: new Array(16).fill(0), relations: [{ a: 0, b: 5, op: '<' }] })).toBe(false); // không kề
    expect(gridEngine.isPublicData({ size: 4, variant: 'futoshiki', givens: new Array(16).fill(0), relations: [{ a: 3, b: 4, op: '<' }] })).toBe(false); // khác hàng
    expect(gridEngine.isPublicData({ size: 4, variant: 'futoshiki', givens: new Array(16).fill(0), relations: [{ a: 0, b: 4, op: '<' }] })).toBe(true);
  });
});

describe('nonogram', () => {
  it('từ chối lưới lệch gợi ý; ô X (2) tính là trống', () => {
    const g = nonogramEngine.generate({ engine: 'nonogram', variant: 'classic', size: 7, params: { density: 55 } }, 'nono');
    const xs = g.solution.map((v) => (v === 1 ? 1 : 2));
    expect(nonogramEngine.check(g.publicData, xs).solved).toBe(true);
    const bad = g.solution.slice();
    bad[3] = bad[3] === 1 ? 0 : 1;
    const res = nonogramEngine.check(g.publicData, bad);
    expect(res.solved).toBe(false);
    expect(res.feedback?.code).toBe('CLUES');
  });

  it('gợi ý hàng/cột rỗng dùng mảng [] và bộ giải theo dòng xử lý đúng', () => {
    const grid = [1, 1, 1, 0, 0, 0, 1, 0, 0];
    const p = { size: 3, ...cluesOf(grid, 3) };
    expect(p.rows).toEqual([[3], [], [1]]);
    expect(nonogramEngine.isPublicData(p)).toBe(true);
    expect(nonogramLineSolve(p)?.grid).toEqual(grid);
  });

  it('isPublicData chặn dữ liệu sai', () => {
    expect(nonogramEngine.isPublicData({ size: 3, rows: [[4], [], []], cols: [[1], [1], [1]] })).toBe(false);
    expect(nonogramEngine.isPublicData({ size: 3, rows: [[1], [], []], cols: [[1], [1], []] })).toBe(false); // tổng lệch
    expect(nonogramEngine.isPublicData({ size: 3, rows: [[], [], []], cols: [[], [], []] })).toBe(false); // bàn trống
    expect(nonogramEngine.isPublicData({ size: 3, rows: [[2, 1]], cols: [] })).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { randomInt } from 'node:crypto';
import { MILESTONES } from '@/lib/campaign/definition';
import { FINAL_LIMITED_TOTAL, FINAL_REWARDS, TOTAL_WEIGHT_BP, commonWeightBase, limitedWeightBase } from '@/lib/campaign/final-rewards';
import { currentProbabilities, drawFinal, validateWeights, type DrawCandidate } from '@/lib/rewards/draw';

const base = (): DrawCandidate[] =>
  FINAL_REWARDS.map((f) => ({ code: f.code, weightBp: f.weightBp, limited: f.quantity !== null, isFree: f.isFree, inStock: true }));
const fixed = (...values: number[]) => {
  let i = 0;
  return () => values[i++]!;
};

const COMMONS = ['VPS_50_3M', 'CLOUD_50_3M', 'VPS_50_SSD10', 'CLOUD_50_SSD10'];

describe('PRIZE-09: cấu hình trọng số (bảng quà v3, 17/12/2026)', () => {
  it('tổng 10000 bp, không âm, đúng số lượng từng quà giới hạn, đúng phân nhóm', () => {
    expect(validateWeights(base())).toEqual([]);
    expect(FINAL_REWARDS.reduce((s, f) => s + f.weightBp, 0)).toBe(TOTAL_WEIGHT_BP);
    const qty = Object.fromEntries(FINAL_REWARDS.map((f) => [f.code, f.quantity]));
    expect(qty).toEqual({
      FREE_CLOUD_PLATINUM: 1, FREE_VPS_AMD: 2, FREE_VPS_PLATINUM: 2, FREE_VPS_GOLD: 2,
      VPS_88: 2, VPS_70_1M: 5, CLOUD_60_1M: 5,
      VPS_50_3M: null, CLOUD_50_3M: null, VPS_50_SSD10: null, CLOUD_50_SSD10: null,
    });
    expect(FINAL_LIMITED_TOTAL).toBe(19);
    expect(limitedWeightBase()).toBe(520);
    expect(commonWeightBase()).toBe(9480);
    for (const f of FINAL_REWARDS) expect(f.name).not.toMatch(/giảm thêm/i);
  });
  it('mã: giảm ≥60% và FREE → mã riêng; giảm ≤50% → mã chung', () => {
    const mode = Object.fromEntries([...FINAL_REWARDS, ...MILESTONES].map((f) => [f.code, f.codeMode]));
    for (const c of ['VPS_88', 'VPS_70_1M', 'CLOUD_60_1M']) expect(mode[c]).toBe('UNIQUE');
    for (const c of [...COMMONS, 'MILESTONE_VPS_20', 'MILESTONE_VPS_3M', 'MILESTONE_VPS_35', 'MILESTONE_VPS_45']) expect(mode[c]).toBe('SHARED');
    for (const f of FINAL_REWARDS.filter((x) => x.isFree)) expect(f.codeMode).toBe('UNIQUE');
  });
  it('quà mốc 30/90/150/180', () => {
    expect(MILESTONES.filter((m) => !m.requiresAllLevels).map((m) => [m.points, m.name])).toEqual([
      [30, 'Voucher VPS giảm 20%'],
      [90, 'Voucher VPS +3 tháng sử dụng'],
      [150, 'Voucher VPS giảm 35%'],
      [180, 'Voucher VPS giảm 45%'],
    ]);
  });
  it('từ chối cấu hình sai', () => {
    const bad = base();
    bad[0]!.weightBp = -10;
    expect(validateWeights(bad).length).toBeGreaterThan(0);
    expect(() => drawFinal(bad, { accountHasFree: false }, fixed(0))).toThrow();
  });
});

describe('PRIZE-10: ánh xạ biên từng khoảng trọng số (RNG giả lập chỉ trong test)', () => {
  const cases: [number, string][] = [
    [0, 'FREE_CLOUD_PLATINUM'], [9, 'FREE_CLOUD_PLATINUM'], [10, 'FREE_VPS_AMD'], [29, 'FREE_VPS_AMD'], [30, 'FREE_VPS_PLATINUM'],
    [49, 'FREE_VPS_PLATINUM'], [50, 'FREE_VPS_GOLD'], [69, 'FREE_VPS_GOLD'], [70, 'VPS_88'], [119, 'VPS_88'], [120, 'VPS_70_1M'],
    [319, 'VPS_70_1M'], [320, 'CLOUD_60_1M'], [519, 'CLOUD_60_1M'],
  ];
  for (const [r, code] of cases) {
    it(`r1=${r} → ${code}`, () => expect(drawFinal(base(), { accountHasFree: false }, fixed(r)).code).toBe(code));
  }
  const commonCases: [number, string][] = [[0, 'VPS_50_3M'], [2369, 'VPS_50_3M'], [2370, 'CLOUD_50_3M'], [4739, 'CLOUD_50_3M'], [4740, 'VPS_50_SSD10'], [7109, 'VPS_50_SSD10'], [7110, 'CLOUD_50_SSD10'], [9479, 'CLOUD_50_SSD10']];
  for (const [r2, code] of commonCases) {
    it(`r1=520 (không giới hạn), r2=${r2} → ${code}`, () => expect(drawFinal(base(), { accountHasFree: false }, fixed(520, r2)).code).toBe(code));
  }
  it('r1=9999 → quà không giới hạn', () => expect(drawFinal(base(), { accountHasFree: false }, fixed(9999, 0)).code).toBe('VPS_50_3M'));
});

describe('PRIZE-04/05/06: hết suất và giới hạn FREE', () => {
  it('một loại hết suất → không trúng loại đó; quà hiếm khác giữ nguyên xác suất', () => {
    const c = base().map((d) => (d.code === 'VPS_88' ? { ...d, inStock: false } : d));
    // r1 = 70 trước đây là VPS_88; giờ các quà còn hàng xếp liền: 0..69 FREE, 70..269 VPS_70_1M
    expect(drawFinal(c, { accountHasFree: false }, fixed(70)).code).toBe('VPS_70_1M');
    const p = currentProbabilities(c, { accountHasFree: false });
    expect(p.VPS_88).toBe(0);
    expect(p.VPS_70_1M).toBeCloseTo(0.02, 10);
    expect(p.CLOUD_60_1M).toBeCloseTo(0.02, 10);
    expect(p.FREE_VPS_AMD).toBeCloseTo(0.002, 10);
    // Phần 0,5% chuyển sang 4 quà không giới hạn theo tỷ lệ gốc
    expect(p.VPS_50_3M).toBeCloseTo((0.948 + 0.005) / 4, 10);
    const sum = Object.values(p).reduce((s, x) => s + x, 0);
    expect(sum).toBeCloseTo(1, 10);
  });
  it('tất cả quà giới hạn hết → 100% quà không giới hạn, chia đều', () => {
    const c = base().map((d) => (d.limited ? { ...d, inStock: false } : d));
    const p = currentProbabilities(c, { accountHasFree: false });
    for (const code of COMMONS) expect(p[code]).toBeCloseTo(0.25, 10);
    for (let r = 0; r < 10000; r += 37) expect(COMMONS).toContain(drawFinal(c, { accountHasFree: false }, fixed(r, r % 9480)).code);
  });
  it('tài khoản đã có FREE → không thể trúng FREE thứ hai', () => {
    for (let r = 0; r < 70; r++) {
      const code = drawFinal(base(), { accountHasFree: true }, fixed(r, 0)).code;
      expect(code.startsWith('FREE_')).toBe(false);
    }
    const p = currentProbabilities(base(), { accountHasFree: true });
    expect(p.FREE_VPS_GOLD).toBe(0);
    expect(p.VPS_88).toBeCloseTo(0.005, 10);
  });
});

describe('PRIZE-11: phân phối lớn với tồn kho đủ', () => {
  it('tần suất gần trọng số (sai số thống kê 5σ)', () => {
    const N = 400_000;
    const counts: Record<string, number> = {};
    const rng = (m: number) => randomInt(0, m);
    for (let i = 0; i < N; i++) {
      const c = drawFinal(base(), { accountHasFree: false }, rng).code;
      counts[c] = (counts[c] ?? 0) + 1;
    }
    for (const f of FINAL_REWARDS) {
      const p = f.weightBp / 10000;
      const sigma = Math.sqrt(N * p * (1 - p));
      expect(Math.abs((counts[f.code] ?? 0) - N * p)).toBeLessThan(5 * sigma + 1);
    }
  });
});

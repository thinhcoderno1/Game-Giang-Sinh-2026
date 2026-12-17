import { describe, expect, it } from 'vitest';
import { CAPTCHA_SCORE, REVIEW_SCORE, SIGNALS, assessRisk, fastSolveFloorMs } from '@/lib/security/risk-rules';
import { computeStatuses } from '@/lib/services/challenges';
import { isFinalEligible, reachedRewardMilestones, runScore } from '@/lib/points/rules';

const sig = (kind: keyof typeof SIGNALS, n = 1) => Array.from({ length: n }, () => ({ kind, weight: SIGNALS[kind].weight }));

describe('Chấm điểm rủi ro — không bao giờ rà soát chỉ vì chung IP hoặc chơi nhanh', () => {
  it('Chung IP (dù rất nhiều lần) → không CAPTCHA, không rà soát', () => {
    const a = assessRisk(sig('IP_CROWD', 50));
    expect(a.score).toBeLessThan(CAPTCHA_SCORE);
    expect(a.review).toBe(false);
  });

  it('Chỉ giải nhanh (24 minigame đều nhanh, không tương tác) → không rà soát', () => {
    const a = assessRisk([...sig('FAST_SOLVE', 24), ...sig('NO_INTERACTION', 24)]);
    expect(a.review).toBe(false);
    expect(a.score).toBeLessThan(REVIEW_SCORE);
  });

  it('Chơi nhanh + chung IP vẫn không đủ rà soát', () => {
    const a = assessRisk([...sig('FAST_SOLVE', 24), ...sig('IP_CROWD', 10)]);
    expect(a.review).toBe(false);
  });

  it('Một tín hiệu mạnh đơn lẻ → có thể yêu cầu CAPTCHA nhưng không rà soát', () => {
    const a = assessRisk(sig('REFERRAL_SAME_DEVICE'));
    expect(a.captcha).toBe(true);
    expect(a.review).toBe(false);
  });

  it('Nhiều nhóm tín hiệu mạnh kết hợp (thiết bị + referral) → rà soát', () => {
    const a = assessRisk([...sig('DEVICE_SHARED'), ...sig('REFERRAL_SAME_DEVICE')]);
    expect(a.review).toBe(true);
    expect(a.strongCategories.sort()).toEqual(['device', 'referral']);
  });

  it('Tín hiệu không xác định bị bỏ qua', () => {
    expect(assessRisk([{ kind: 'UNKNOWN', weight: 999 }]).score).toBe(0);
  });

  it('Ngưỡng giải nhanh tăng theo kích thước bảng', () => {
    expect(fastSolveFloorMs('nonogram', 12)).toBeGreaterThan(fastSolveFloorMs('nonogram', 5));
    expect(fastSolveFloorMs('circuit', 8)).toBeGreaterThan(fastSolveFloorMs('circuit', 4));
  });
});

describe('Điểm v4 (1 minigame/màn)', () => {
  it('30 điểm/màn, tối đa 240', () => {
    expect(runScore(0)).toBe(0);
    expect(runScore(1)).toBe(30);
    expect(runScore(3)).toBe(90);
    expect(runScore(8)).toBe(240);
    expect(runScore(99)).toBe(240);
  });
  it('Kho quà cuối cần 240 điểm VÀ đủ 8 màn', () => {
    expect(isFinalEligible(240, 8)).toBe(true);
    expect(isFinalEligible(210, 7)).toBe(false);
    expect(isFinalEligible(240, 7)).toBe(false);
  });
  it('Mốc 30/90/150/180 (không gồm mốc kho quà cuối)', () => {
    expect(reachedRewardMilestones(29).map((m) => m.points)).toEqual([]);
    expect(reachedRewardMilestones(30).map((m) => m.points)).toEqual([30]);
    expect(reachedRewardMilestones(180).map((m) => m.points)).toEqual([30, 90, 150, 180]);
    expect(reachedRewardMilestones(240).map((m) => m.points)).toEqual([30, 90, 150, 180]);
  });
});

describe('Thứ tự màn', () => {
  it('Chỉ màn đầu tiên chưa xong được mở; còn lại khóa', () => {
    const st = computeStatuses([
      { level: 1, stage: 1, status: 'COMPLETED', solveMs: 1000 },
      { level: 2, stage: 1, status: 'IN_PROGRESS', solveMs: null },
    ]);
    expect(st.size).toBe(8);
    expect(st.get(0)!.status).toBe('COMPLETED');
    expect(st.get(1)!.status).toBe('IN_PROGRESS');
    expect(st.get(2)!.status).toBe('LOCKED');
    expect(st.get(7)!.status).toBe('LOCKED');
    expect(computeStatuses([]).get(0)!.status).toBe('AVAILABLE');
  });
  it('Tiến độ minigame 2–3 của lượt cũ (trước v4) không làm lệch thứ tự màn', () => {
    const st = computeStatuses([
      { level: 1, stage: 1, status: 'COMPLETED', solveMs: 1000 },
      { level: 1, stage: 2, status: 'COMPLETED', solveMs: 1000 },
      { level: 1, stage: 3, status: 'IN_PROGRESS', solveMs: null },
    ]);
    expect(st.get(0)!.status).toBe('COMPLETED');
    expect(st.get(1)!.status).toBe('AVAILABLE'); // màn 2 mở, không bị "COMPLETED" giả từ minigame 1.2
    expect(st.get(2)!.status).toBe('LOCKED');
  });
});

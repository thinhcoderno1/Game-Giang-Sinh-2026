/** Luật điểm V2 (thuần). Dùng chung client/server để hiển thị; server là nguồn quyết định. */
import { MILESTONES, POINTS, type MilestoneDef } from '@/lib/campaign/definition';

/** điểm_lượt = 30 × số minigame (= số màn, v4) đã hoàn thành trong lượt (tối đa 8 → 240) */
export function runScore(challengesCompleted: number): number {
  return POINTS.challengeComplete * Math.min(challengesCompleted, POINTS.totalChallenges);
}

/** Đủ điều kiện quà cuối: 240 điểm VÀ đủ 8 màn của lượt */
export function isFinalEligible(score: number, challengesCompleted: number): boolean {
  return score >= POINTS.finalThreshold && challengesCompleted >= POINTS.totalChallenges;
}

/** Các mốc có quà (trừ mốc mở kho quà cuối) đã đạt theo điểm của một lượt */
export function reachedRewardMilestones(score: number): MilestoneDef[] {
  return MILESTONES.filter((m) => !m.requiresAllLevels && score >= m.points);
}

/** V2: mỗi mốc 1 lần / tài khoản → khóa nguồn chỉ là mã mốc */
export function milestoneSourceKey(key: string): string {
  return key;
}

/**
 * v4 (1 minigame/màn): chỉ sự kiện điểm của minigame 1 mỗi màn thuộc hành trình hiện tại. Điểm minigame 2–3 của lượt
 * tạo trước v4 vẫn nằm trong sổ điểm (không xóa) nhưng không được tính → không thể vượt 8 màn = 240 điểm.
 */
export const CURRENT_CHALLENGE_KEY = { endsWith: ':1' } as const;

export function challengeSourceKey(runId: string, level: number, stage: number): string {
  return `${runId}:${level}:${stage}`;
}

/** Số màn hoàn thành = số màn có đủ minigame (v4: 1 minigame/màn) */
export function levelsCompletedFrom(done: { level: number; stage: number }[]): number {
  const per = new Map<number, number>();
  for (const d of done) per.set(d.level, (per.get(d.level) ?? 0) + 1);
  return [...per.values()].filter((n) => n >= POINTS.challengesPerLevel).length;
}

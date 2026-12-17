import 'server-only';
import type { Tx } from '@/lib/db';
import { MILESTONES, POINTS } from '@/lib/campaign/definition';
import { CURRENT_CHALLENGE_KEY, isFinalEligible, milestoneSourceKey, reachedRewardMilestones, runScore } from '@/lib/points/rules';
import { audit, track } from '@/lib/server/audit';
import { rewardDef } from './reward-defs';

export const OPEN_RUN_STATUSES = ['ACTIVE', 'ALL_LEVELS_COMPLETED', 'FINAL_ELIGIBLE'] as const;

export interface RunEvaluation {
  score: number;
  challengesCompleted: number;
  status: string;
  /** Mốc vừa mở khóa trong lần đánh giá này (quà mốc chỉ phát 1 lần / tài khoản) */
  newMilestones: { key: string; label: string; name: string }[];
}

/**
 * Tính điểm lượt từ ledger, cấp quà mốc (1 lần / mốc / TÀI KHOẢN nhờ unique source_key), cập nhật trạng thái lượt.
 * PHẢI gọi trong transaction đang giữ khóa campaign_users của user.
 */
export async function evaluateRun(tx: Tx, ctx: { campaignId: string; userId: string; runId: string; redeemUntil: Date; participantStatus: string }): Promise<RunEvaluation> {
  const [challengesCompleted, run] = await Promise.all([
    tx.pointEvent.count({ where: { campaignId: ctx.campaignId, userId: ctx.userId, sourceType: 'CHALLENGE_COMPLETE', runId: ctx.runId, sourceKey: CURRENT_CHALLENGE_KEY } }),
    tx.gameRun.findUniqueOrThrow({ where: { id: ctx.runId } }),
  ]);
  const score = runScore(challengesCompleted);
  const newMilestones: RunEvaluation['newMilestones'] = [];
  if (run.status === 'FINAL_CLAIMED' || run.status === 'EXPIRED') return { score, challengesCompleted, status: run.status, newMilestones };

  for (const m of reachedRewardMilestones(score)) {
    const def = await rewardDef(tx, ctx.campaignId, m.code);
    const { count } = await tx.rewardGrant.createMany({
      data: [
        {
          campaignId: ctx.campaignId,
          userId: ctx.userId,
          runId: ctx.runId,
          sourceType: 'MILESTONE',
          sourceKey: milestoneSourceKey(m.key),
          rewardDefinitionId: def.id,
          expiresAt: ctx.redeemUntil,
          // Tài khoản đang rà soát: quà được ghi nhận nhưng tạm giữ (REVIEW) tới khi admin xác minh — không đổi cơ cấu quà
          status: ctx.participantStatus === 'ACTIVE' ? 'AVAILABLE' : 'REVIEW',
        },
      ],
      skipDuplicates: true,
    });
    if (count > 0) {
      newMilestones.push({ key: m.key, label: m.label, name: m.name });
      await audit(tx, { actorType: 'SYSTEM', action: 'MILESTONE_GRANTED', entityType: 'run', entityId: ctx.runId, after: { milestone: m.key, score } });
      await track(tx, 'milestone_unlocked', `${ctx.userId}:${m.key}`, ctx.userId, { milestone: m.key });
    }
  }

  let status = run.status as string;
  if (challengesCompleted >= POINTS.totalChallenges) {
    status = isFinalEligible(score, challengesCompleted) ? 'FINAL_ELIGIBLE' : 'ALL_LEVELS_COMPLETED';
  }
  if (status !== run.status) {
    await tx.gameRun.update({
      where: { id: run.id },
      data: { status: status as 'ALL_LEVELS_COMPLETED' | 'FINAL_ELIGIBLE', completedAt: run.completedAt ?? new Date() },
    });
    if (status === 'FINAL_ELIGIBLE') {
      const legendary = MILESTONES.find((x) => x.requiresAllLevels)!;
      newMilestones.push({ key: legendary.key, label: legendary.label, name: legendary.name });
      await track(tx, 'final_eligible', run.id, ctx.userId);
    }
  }
  return { score, challengesCompleted, status, newMilestones };
}

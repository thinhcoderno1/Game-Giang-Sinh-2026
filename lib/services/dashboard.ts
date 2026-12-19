import 'server-only';
import type { User } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/db';
import { MILESTONES, POINTS, REFERRAL } from '@/lib/campaign/definition';
import { campaignStatus, getCampaign, type CampaignStatus } from '@/lib/campaign/service';
import { playGap, verificationGap } from '@/lib/auth/session';
import { ensureParticipant } from './participants';
import { getRunMap, type RunMap } from './challenges';
import { OPEN_RUN_STATUSES } from './run-eval';
import { reconcileInviter } from './referrals';

/**
 * Bảng điều khiển sau đăng nhập (V2). Không còn điểm danh.
 * Mốc quà: nhận MỘT LẦN cho mỗi tài khoản trong toàn chương trình (theo bản ghi reward_grants MILESTONE).
 * Kho quà cuối: mỗi lượt đủ 240 điểm + đủ 8 màn được mở một lần.
 * Đọc dashboard KHÔNG tiêu lượt chơi.
 */
export interface Dashboard {
  now: string;
  status: CampaignStatus;
  user: {
    displayName: string;
    verified: boolean;
    verificationIssue: { code: string; message: string } | null;
    identityVerified: boolean;
    participantStatus: string;
    onboarded: boolean;
  };
  runs: { total: number; used: number; available: number; fromReferral: number };
  currentRun: (RunMap & { finalEligible: boolean }) | null;
  milestones: { key: string; label: string; points: number; name: string; requiresAllLevels: boolean; claimed: boolean; reachedThisRun: boolean }[];
  completedRuns: { id: string; runNumber: number; status: string; finalReward: string | null }[];
  referral: { code: string | null; qualified: number; pending: number; review: number; progressToNext: number; extraRunsEarned: number; perExtraRun: number };
  rewardCounts: { total: number; available: number; review: number };
}

export function displayNameOf(user: User): string {
  if (user.displayName) return user.displayName.slice(0, 40);
  return `Người chơi …${(user.portalUserId ?? user.id).slice(-4)}`;
}

export async function getDashboard(user: User, now: Date): Promise<Dashboard> {
  const campaign = await getCampaign();
  const participant = await ensureParticipant(campaign, user, now);
  const status = campaignStatus(campaign, now);

  // Đối soát referral còn treo (nhẹ, giới hạn) — không chặn nếu lỗi
  if (status.accepting) await reconcileInviter(user.id, now).catch(() => undefined);

  const [grants, runs, refGroups, rewardGroups, milestoneGrants, finals, cu] = await Promise.all([
    prisma.runGrant.findMany({ where: { campaignId: campaign.id, userId: user.id }, select: { source: true, run: { select: { id: true } } } }),
    prisma.gameRun.findMany({ where: { campaignId: campaign.id, userId: user.id }, orderBy: { runNumber: 'asc' } }),
    prisma.referral.groupBy({ by: ['status'], where: { campaignId: campaign.id, inviterId: user.id }, _count: true }),
    prisma.rewardGrant.groupBy({ by: ['status'], where: { campaignId: campaign.id, userId: user.id }, _count: true }),
    prisma.rewardGrant.findMany({ where: { campaignId: campaign.id, userId: user.id, sourceType: 'MILESTONE' }, select: { sourceKey: true } }),
    prisma.rewardGrant.findMany({ where: { campaignId: campaign.id, userId: user.id, sourceType: 'FINAL' }, select: { runId: true, definition: { select: { name: true } } } }),
    prisma.campaignUser.findUnique({ where: { campaignId_userId: { campaignId: campaign.id, userId: user.id } }, select: { onboardedAt: true } }),
  ]);

  const openRun = runs.find((r) => (OPEN_RUN_STATUSES as readonly string[]).includes(r.status)) ?? null;
  const map = openRun ? await getRunMap(user, openRun.id) : null;
  const currentRun = map ? { ...map, finalEligible: map.runStatus === 'FINAL_ELIGIBLE' } : null;
  const claimedKeys = new Set(milestoneGrants.map((g) => g.sourceKey));
  const score = map?.score ?? 0;
  const done = map?.challengesCompleted ?? 0;

  const finalByRun = new Map(finals.map((f) => [f.runId, f.definition.name]));
  const refCount = (s: string) => refGroups.find((g) => g.status === s)?._count ?? 0;
  const qualified = refCount('QUALIFIED');
  const used = runs.length;
  const available = Math.min(grants.filter((g) => !g.run).length, Math.max(0, REFERRAL.maxRuns - used));
  const extraRunsEarned = grants.some((g) => g.source === 'REFERRAL') ? 1 : 0;
  const gap = playGap(user);
  const identityVerified = !verificationGap(user);

  return {
    now: now.toISOString(),
    status,
    user: {
      displayName: displayNameOf(user),
      verified: !gap,
      verificationIssue: gap,
      identityVerified,
      participantStatus: participant.status,
      onboarded: !!cu?.onboardedAt,
    },
    runs: { total: used + available, used, available, fromReferral: extraRunsEarned },
    currentRun,
    milestones: MILESTONES.map((m) => ({
      key: m.key,
      label: m.label,
      points: m.points,
      name: m.name,
      requiresAllLevels: m.requiresAllLevels,
      claimed: !m.requiresAllLevels && claimedKeys.has(m.key),
      reachedThisRun: score >= m.points && (!m.requiresAllLevels || done >= POINTS.totalChallenges),
    })),
    completedRuns: runs
      .filter((r) => r.id !== openRun?.id)
      .map((r) => ({ id: r.id, runNumber: r.runNumber, status: status.phase === 'ENDED' && r.status !== 'FINAL_CLAIMED' ? 'EXPIRED' : r.status, finalReward: finalByRun.get(r.id) ?? null })),
    referral: {
      code: identityVerified ? participant.referralCode : null,
      qualified,
      pending: refCount('PENDING') + refCount('VERIFIED'),
      review: refCount('REVIEW'),
      progressToNext: extraRunsEarned ? REFERRAL.perExtraRun : Math.min(qualified, REFERRAL.perExtraRun),
      extraRunsEarned,
      perExtraRun: REFERRAL.perExtraRun,
    },
    rewardCounts: {
      total: rewardGroups.reduce((s, g) => s + g._count, 0),
      available: rewardGroups.find((g) => g.status === 'AVAILABLE')?._count ?? 0,
      review: rewardGroups.find((g) => g.status === 'REVIEW')?._count ?? 0,
    },
  };
}

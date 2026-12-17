import { randomBytes } from 'node:crypto';
import { prisma } from '@/lib/db';
import { bootstrapCampaign } from '@/lib/campaign/bootstrap';
import { LEVELS, POINTS } from '@/lib/campaign/definition';
import { clearRewardDefCache } from '@/lib/services/reward-defs';
import { startChallenge, submitChallenge } from '@/lib/services/challenges';
import type { User } from '@/lib/generated/prisma/client';
import { resetRateLimits } from '@/lib/security/rate-limit';

/** Giờ Việt Nam → Date. VD: vn('2026-12-18 09:00') */
export function vn(local: string): Date {
  const [d, t = '00:00:00'] = local.split(' ');
  const time = t.length === 5 ? `${t}:00` : t;
  return new Date(`${d}T${time}+07:00`);
}

export async function resetDb(): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`);
  clearRewardDefCache();
  resetRateLimits();
}

export async function setupCampaign(state: 'ACTIVE' | 'PAUSED' | 'DRAFT' = 'ACTIVE'): Promise<string> {
  const { campaignId } = await bootstrapCampaign(prisma as never, process.env.CAMPAIGN_SLUG ?? 'noel-2026');
  await prisma.campaign.update({ where: { id: campaignId }, data: { state, configApprovedAt: new Date(), configApprovedBy: 'test' } });
  return campaignId;
}

let seq = 0;
export async function makeUser(opts: { verified?: boolean; emailVerified?: boolean; createdAt?: Date; name?: string } = {}): Promise<User> {
  seq++;
  const verified = opts.verified !== false;
  // Tài khoản Game (email). createdAt = thời điểm tạo tài khoản (first_seen_at) — dùng cho kiểm tra "tài khoản mới" của referral
  return prisma.user.create({
    data: {
      email: `user${seq}-${randomBytes(4).toString('hex')}@test.local`,
      verifiedAt: verified ? new Date() : null,
      emailVerifiedAt: verified && opts.emailVerified !== false ? new Date() : null,
      firstSeenAt: opts.createdAt ?? new Date('2025-01-01T00:00:00Z'),
      displayName: opts.name ?? `User ${seq}`,
    },
  });
}

/** Giải một minigame bằng lời giải đã lưu của server (mô phỏng người chơi giải đúng) và nộp qua service thật */
export async function solveChallenge(user: User, runId: string, level: number, stage: number, now: Date) {
  await startChallenge(user, runId, level, stage, now, null);
  const puzzle = await prisma.puzzleInstance.findUniqueOrThrow({ where: { runId_level_stage: { runId, level, stage } }, select: { solutionJson: true } });
  return submitChallenge(user, runId, level, stage, puzzle.solutionJson as number[], now, null);
}

/** Hoàn thành tuần tự các màn 1..upToLevel (đủ 3 minigame mỗi màn) */
export async function completeLevels(user: User, runId: string, upToLevel: number, now: Date) {
  let last: Awaited<ReturnType<typeof solveChallenge>> | null = null;
  for (const l of LEVELS.filter((x) => x.level <= upToLevel)) {
    for (const c of l.challenges) last = await solveChallenge(user, runId, l.level, c.stage, now);
  }
  return last;
}

/** Hoàn thành N minigame đầu tiên theo thứ tự */
export async function completeChallenges(user: User, runId: string, n: number, now: Date) {
  let done = 0;
  let last: Awaited<ReturnType<typeof solveChallenge>> | null = null;
  for (const l of LEVELS) {
    for (const c of l.challenges) {
      if (done >= n) return last;
      last = await solveChallenge(user, runId, l.level, c.stage, now);
      done++;
    }
  }
  return last;
}

/**
 * Fixture nhanh: tạo một lượt đủ điều kiện quà cuối (240 điểm, 24 minigame) bằng cách ghi trực tiếp ledger
 * (chỉ dùng cho test claim/concurrency). `challenges` < 24 để tạo lượt CHƯA đủ điều kiện.
 */
export async function makeEligibleRunFixture(campaignId: string, userId: string, challenges: number = POINTS.totalChallenges, runNumber = 1): Promise<string> {
  // Lượt 1 = lượt mặc định (batch 0); lượt sau = lượt thưởng referral (batch 1, 2, …)
  const source = runNumber === 1 ? ('DEFAULT' as const) : ('REFERRAL' as const);
  const batch = runNumber - 1;
  const grant = await prisma.runGrant.upsert({
    where: { campaignId_userId_source_batch: { campaignId, userId, source, batch } },
    create: { campaignId, userId, source, batch },
    update: {},
  });
  await prisma.campaignUser.createMany({ data: [{ campaignId, userId, referralCode: randomBytes(5).toString('hex').toUpperCase().slice(0, 8) }], skipDuplicates: true });
  const status = challenges >= POINTS.totalChallenges ? 'FINAL_ELIGIBLE' : 'ACTIVE';
  const run = await prisma.gameRun.create({ data: { campaignId, userId, grantId: grant.id, runNumber, status } });
  const data: { campaignId: string; userId: string; runId: string; sourceType: 'CHALLENGE_COMPLETE'; sourceKey: string; points: number }[] = [];
  let i = 0;
  for (const l of LEVELS) {
    for (const c of l.challenges) {
      if (i++ >= challenges) break;
      data.push({ campaignId, userId, runId: run.id, sourceType: 'CHALLENGE_COMPLETE', sourceKey: `${run.id}:${l.level}:${c.stage}`, points: POINTS.challengeComplete });
    }
  }
  if (data.length) await prisma.pointEvent.createMany({ data });
  return run.id;
}

import 'server-only';
import { prisma } from '@/lib/db';
import { devToolsEnabled, getEnv } from '@/lib/env';
import { bootstrapCampaign } from '@/lib/campaign/bootstrap';
import { verificationGap } from '@/lib/auth/session';
import { CONFIG_VERSION, LEVELS, POINTS, REFERRAL } from '@/lib/campaign/definition';
import { TOTAL_WEIGHT_BP } from '@/lib/campaign/final-rewards';
import { getCampaign } from '@/lib/campaign/service';
import type { User } from '@/lib/generated/prisma/client';
import { randomToken } from '@/lib/security/crypto';
import { resetRateLimits } from '@/lib/security/rate-limit';
import { AppError } from '@/lib/server/errors';
import { audit } from '@/lib/server/audit';
import { startChallenge, submitChallenge } from '@/lib/services/challenges';
import { clearRewardDefCache, finalRewardInventory } from '@/lib/services/reward-defs';
import { recordReferralOnLogin, tryQualifyReferralForInvitee } from '@/lib/services/referrals';
import { claimFinal } from '@/lib/services/rewards';
import { startRun } from '@/lib/services/runs';

/**
 * CÔNG CỤ GIẢ LẬP — CHỈ development/test (DEV_TOOLS_ENABLED và APP_ENV ≠ staging/production).
 * Mọi dữ liệu tạo ra là dữ liệu thử nghiệm trên DB dev; không có quà thật nào được phát.
 */
export function assertDevTools(): void {
  const e = getEnv();
  if (!devToolsEnabled() || (e.APP_ENV !== 'development' && e.APP_ENV !== 'test')) throw new AppError('NOT_FOUND', 'Not found');
}

async function devAudit(action: string, after: object): Promise<void> {
  await audit(prisma, { actorType: 'SYSTEM', action: `DEV_${action}`, entityType: 'dev', entityId: 'dev-tools', after });
}

export async function setClock(input: { fixedNow?: string | null; offsetMs?: number }): Promise<void> {
  assertDevTools();
  const fixedNow = input.fixedNow ? new Date(input.fixedNow) : null;
  if (fixedNow && Number.isNaN(fixedNow.getTime())) throw new AppError('VALIDATION_FAILED', 'Thời gian không hợp lệ.');
  const offsetMs = BigInt(Math.trunc(input.offsetMs ?? 0));
  await prisma.devClock.upsert({ where: { id: 1 }, create: { id: 1, fixedNow, offsetMs }, update: { fixedNow, offsetMs } });
  await devAudit('CLOCK', { fixedNow, offsetMs: offsetMs.toString() });
}

export async function setCampaignState(state: 'ACTIVE' | 'PAUSED'): Promise<void> {
  assertDevTools();
  const c = await getCampaign();
  await prisma.campaign.update({ where: { id: c.id }, data: { state } });
  await devAudit('CAMPAIGN_STATE', { state });
}

export async function setInventory(code: string, remaining: number | 'full'): Promise<void> {
  assertDevTools();
  const c = await getCampaign();
  const def = await prisma.rewardDefinition.findFirst({ where: { campaignId: c.id, configVersion: CONFIG_VERSION, code, quantity: { not: null } } });
  if (!def || def.quantity === null) throw new AppError('NOT_FOUND', 'Không có quà giới hạn này.');
  const v = remaining === 'full' ? def.quantity : Math.max(0, Math.min(def.quantity, Math.trunc(remaining)));
  await prisma.rewardInventory.update({ where: { rewardDefinitionId: def.id }, data: { remainingQuantity: v } });
  await devAudit('INVENTORY', { code, remaining: v });
}

/**
 * Giải nhanh một minigame bằng lời giải đã lưu của server (dev) — vẫn nộp qua submitChallenge thật
 * (server kiểm tra luật, cấp điểm, xét mốc như bình thường).
 */
async function devSolve(user: User, runId: string, level: number, stage: number, now: Date): Promise<void> {
  // Công cụ giả lập (chỉ dev/test, bị chặn ở production): coi như vừa qua CAPTCHA để việc giải tức thì
  // (sinh tín hiệu FAST_SOLVE) không chặn chính công cụ. Người chơi thật vẫn bị hỏi CAPTCHA bình thường.
  const devSession = { captchaAt: now };
  const view = await startChallenge(user, runId, level, stage, now, devSession);
  if (view.status === 'COMPLETED') return;
  const puzzle = await prisma.puzzleInstance.findUniqueOrThrow({ where: { runId_level_stage: { runId, level, stage } }, select: { solutionJson: true } });
  const r = await submitChallenge(user, runId, level, stage, puzzle.solutionJson as number[], now, devSession);
  if (!r.solved) throw new Error(`dev solve failed at ${level}.${stage}`);
}

/** Hoàn thành nhanh các minigame theo thứ tự cho tới (level, stage) — dùng để playtest màn khó mà không phải chơi lại từ đầu */
export async function skipTo(user: User, level: number, stage: number, now: Date): Promise<string> {
  assertDevTools();
  const run = await startRun(user, now);
  const target = (Math.max(1, Math.min(8, level)) - 1) * POINTS.challengesPerLevel + (Math.max(1, Math.min(POINTS.challengesPerLevel, stage)) - 1);
  for (const l of LEVELS) {
    for (const c of l.challenges) {
      if ((l.level - 1) * POINTS.challengesPerLevel + (c.stage - 1) >= target) continue;
      await devSolve(user, run.runId, l.level, c.stage, now);
    }
  }
  await devAudit('SKIP_TO', { runId: run.runId, level, stage });
  return run.runId;
}

/** Tạo người được mời giả lập đã xác minh và có thể cho họ vượt đủ các màn đầu. */
export async function simulateReferrals(inviter: User, count: number, completeLevel1: boolean, now: Date): Promise<{ created: number }> {
  assertDevTools();
  const gap = verificationGap(inviter);
  if (gap) throw new AppError(gap.code, gap.message);
  const c = await getCampaign();
  const p = await prisma.campaignUser.findUnique({ where: { campaignId_userId: { campaignId: c.id, userId: inviter.id } } });
  if (!p) throw new AppError('VALIDATION_FAILED', 'Hãy vào trang Hành trình một lần để tạo mã giới thiệu trước.');
  const n = Math.max(1, Math.min(30, Math.trunc(count)));
  for (let i = 0; i < n; i++) {
    const invitee = await prisma.user.create({
      data: {
        portalUserId: `dev-sim-${randomToken(6).toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        verifiedAt: now,
        emailVerifiedAt: now,
        firstSeenAt: now, // "tài khoản mới" theo đồng hồ giả lập
        displayName: `Bạn mời giả lập ${i + 1}`,
      },
    });
    await recordReferralOnLogin(invitee, true, { code: p.referralCode, at: now.getTime() - 1000 }, now);
    if (completeLevel1) { // tên tham số giữ nguyên cho tương thích API dev; nay = hoàn thành đủ các màn điều kiện referral
      // Người được mời phải hoàn thành đủ REFERRAL.qualifyingLevels màn đầu (v4: 3 màn × 1 minigame)
      const run = await startRun(invitee, now);
      for (let level = 1; level <= REFERRAL.qualifyingLevels; level++)
        for (let stage = 1; stage <= POINTS.challengesPerLevel; stage++) await devSolve(invitee, run.runId, level, stage, now);
      await tryQualifyReferralForInvitee(invitee.id, now);
    }
  }
  await devAudit('SIMULATE_REFERRALS', { inviter: inviter.id, count: n, completeLevel1 });
  return { created: n };
}

/**
 * Mở kho báu với kết quả CHỈ ĐỊNH để kiểm thử giao diện/luồng từng loại quà (dev).
 * Vẫn đi qua claimFinal thật (khóa, tồn kho, giới hạn FREE) — chỉ thay RNG bằng giá trị xác định.
 */
export async function forcedClaim(user: User, runId: string, code: string, now: Date, session: { captchaAt: Date | null } | null = null) {
  assertDevTools();
  const c = await getCampaign();
  const hasFree = (await prisma.freeRewardClaim.count({ where: { campaignId: c.id, userId: user.id } })) > 0;
  const table = await finalRewardInventory(c.id);
  const target = table.find((t) => t.code === code);
  if (!target) throw new AppError('NOT_FOUND', 'Không có quà này.');
  const limited = table.filter((t) => t.quantity !== null && (t.inventory?.remainingQuantity ?? 0) > 0 && !(hasFree && t.isFree));
  const commons = table.filter((t) => t.quantity === null);
  let r1: number;
  let r2 = 0;
  if (target.quantity !== null) {
    const idx = limited.findIndex((t) => t.code === code);
    if (idx < 0) throw new AppError('VALIDATION_FAILED', 'Quà này đã hết suất hoặc tài khoản đã có quà FREE.');
    r1 = limited.slice(0, idx).reduce((s, t) => s + (t.weightBp ?? 0), 0);
  } else {
    r1 = TOTAL_WEIGHT_BP - 1;
    const idx = commons.findIndex((t) => t.code === code);
    r2 = commons.slice(0, idx).reduce((s, t) => s + (t.weightBp ?? 0), 0);
  }
  let call = 0;
  const res = await claimFinal(user, runId, now, () => (call++ === 0 ? r1 : r2), session);
  await devAudit('FORCED_CLAIM', { runId, code });
  return res;
}

/**
 * Tạo nhanh một lượt đủ điều kiện kho báu (dev): giải đủ 8 màn qua service thật bằng lời giải đã lưu
 * (mốc quà được xét bởi evaluateRun thật). Chỉ dữ liệu thử nghiệm — không có quà thật.
 */
export async function makeEligibleRun(user: User, now: Date): Promise<string> {
  assertDevTools();
  const run = await startRun(user, now);
  for (const l of LEVELS) for (const c of l.challenges) await devSolve(user, run.runId, l.level, c.stage, now);
  await devAudit('ELIGIBLE_RUN', { runId: run.runId });
  return run.runId;
}

/** Xóa dữ liệu chơi thử, giữ tài khoản Portal giả lập & admin. TRUNCATE (dev) — không bao giờ chạy ở staging/production. */
export async function resetTestData(): Promise<void> {
  assertDevTools();
  const keep = new Set(['_prisma_migrations', 'dev_mock_portal_accounts', 'admin_users', 'admin_sessions', 'dev_clock']);
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public'`;
  const list = tables.map((t) => t.tablename).filter((t) => !keep.has(t));
  await prisma.$executeRawUnsafe(`TRUNCATE ${list.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`);
  clearRewardDefCache();
  resetRateLimits();
  const { campaignId } = await bootstrapCampaign(prisma as never, getEnv().CAMPAIGN_SLUG);
  await prisma.campaign.update({
    where: { id: campaignId },
    data: { state: 'ACTIVE', configApprovedAt: new Date(), configApprovedBy: 'DEV-SEED (không phải phê duyệt thật)', configVersion: CONFIG_VERSION },
  });
}

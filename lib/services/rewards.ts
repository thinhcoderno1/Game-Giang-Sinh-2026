import 'server-only';
import { randomInt } from 'node:crypto';
import type { User } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/db';
import { CONFIG_VERSION, POINTS, TOTAL_WEIGHT_BP } from '@/lib/campaign/definition';
import { assertAccepting, getCampaign } from '@/lib/campaign/service';
import { CURRENT_CHALLENGE_KEY, isFinalEligible, runScore } from '@/lib/points/rules';
import { currentProbabilities, drawFinal, validateWeights, type DrawCandidate, type RandomInt } from '@/lib/rewards/draw';
import { audit, track } from '@/lib/server/audit';
import { AppError } from '@/lib/server/errors';
import { lockParticipant, lockRun, withTx } from '@/lib/server/tx';
import { rewardDefs } from './reward-defs';
import { verificationGap } from '@/lib/auth/session';
import { assertCaptcha } from '@/lib/security/captcha';
import { requiresPortal } from '@/lib/rewards/portal';
import { asCodeMode, assignUniqueCode, sharedCodes, visibleCode, type CodeMode, type CodeStatus } from './reward-codes';

export interface PublicReward {
  id: string;
  code: string;
  name: string;
  tier: string;
  kind: string;
  source: 'MILESTONE' | 'FINAL';
  sourceKey: string;
  status: 'AVAILABLE' | 'REDEEMING' | 'REDEEMED' | 'EXPIRED' | 'REVIEW' | 'CANCELLED';
  conditions: string;
  grantedAt: string;
  expiresAt: string;
  /** Mã voucher — chỉ có khi chủ quà đã xác minh tài khoản và mã đã sẵn sàng */
  voucherCode: string | null;
  /** SHARED = mã chung; UNIQUE = mã riêng của bạn; NONE = không dùng mã */
  codeMode: CodeMode;
  /** READY | LOCKED (cần xác minh để xem) | PENDING (InterData đang chuẩn bị mã) | NONE */
  codeStatus: CodeStatus;
  /** Quà cấp vào tài khoản Portal → cần khai báo email Portal và chờ nhân sự xác minh */
  needsPortal: boolean;
  redemption: { state: string; orderRef: string | null; portalEmail: string | null; updatedAt: string; operatorNote: string | null } | null;
}

/** RNG phía server: CSPRNG. Test có thể truyền RNG giả lập qua tham số (PRIZE-10). */
const secureRandomInt: RandomInt = (max) => randomInt(0, max);

export interface ClaimResult {
  alreadyClaimed: boolean;
  reward: PublicReward;
}

/**
 * Nhận quà cuối (§4.4). Toàn bộ quyết định ở server, trong một transaction:
 * khóa campaign_users → game_runs → reward_inventory (theo id); kiểm tra đủ điều kiện;
 * bốc thăm bằng CSPRNG; trừ tồn kho có điều kiện (remaining > 0, CHECK >= 0);
 * unique (run, FINAL) + unique 1 FREE/tài khoản. Gọi lại → trả về đúng quà đã cấp (PRIZE-07).
 */
export async function claimFinal(user: User, runId: string, now: Date, rng: RandomInt = secureRandomInt, session: { captchaAt: Date | null } | null = null): Promise<ClaimResult> {
  const campaign = await getCampaign();
  const existingFirst = await prisma.rewardGrant.findFirst({ where: { runId, userId: user.id, sourceType: 'FINAL' }, include: { definition: true, redemption: true } });
  if (existingFirst) return { alreadyClaimed: true, reward: toPublicReward(existingFirst, now, await codeContext(user, campaign.id)) };
  const owned = await prisma.gameRun.count({ where: { id: runId, userId: user.id, campaignId: campaign.id } });
  if (!owned) throw new AppError('NOT_FOUND', 'Không tìm thấy lượt chơi.');
  assertAccepting(campaign, now);
  const gap = verificationGap(user);
  if (gap) throw new AppError(gap.code, gap.message);

  const grantId = await withTx(async (tx) => {
    const fresh = await tx.campaign.findUniqueOrThrow({ where: { id: campaign.id } });
    assertAccepting(fresh, now);
    if (!fresh.configApprovedAt || fresh.configVersion !== CONFIG_VERSION) {
      throw new AppError('CAMPAIGN_NOT_ACTIVE', 'Cấu hình quà chưa được phê duyệt.', { status: 503 });
    }
    const p = await lockParticipant(tx, campaign.id, user.id);
    if (!p) throw new AppError('AUTH_REQUIRED', 'Vui lòng đăng nhập lại.');
    const run = await lockRun(tx, runId, user.id);
    if (!run || run.campaign_id !== campaign.id) throw new AppError('NOT_FOUND', 'Không tìm thấy lượt chơi.');

    const already = await tx.rewardGrant.findFirst({ where: { runId, sourceType: 'FINAL' }, select: { id: true } });
    if (already) return { id: already.id, isNew: false };

    // Tài khoản đang rà soát: CHƯA mở kho quà (không bốc thăm) cho tới khi admin xác minh. Không đổi tỷ lệ trúng.
    if (p.status !== 'ACTIVE') throw new AppError('REVIEW_REQUIRED', 'Tài khoản đang được rà soát an toàn. Kho quà sẽ mở sau khi InterData xác minh — vui lòng liên hệ hỗ trợ nếu cần.');
    const cu = await tx.campaignUser.findUnique({ where: { campaignId_userId: { campaignId: campaign.id, userId: user.id } }, select: { riskScore: true } });
    assertCaptcha(cu?.riskScore ?? 0, session, now);
    const openReview = await tx.fraudReview.count({ where: { campaignId: campaign.id, userId: user.id, state: 'OPEN', reasonCode: { startsWith: 'BLOCK_' } } });
    if (openReview > 0) throw new AppError('REVIEW_REQUIRED', 'Tài khoản đang được rà soát. Vui lòng liên hệ hỗ trợ InterData.');

    const challengesCompleted = await tx.pointEvent.count({ where: { campaignId: campaign.id, userId: user.id, sourceType: 'CHALLENGE_COMPLETE', runId, sourceKey: CURRENT_CHALLENGE_KEY } });
    const score = runScore(challengesCompleted);
    if (!isFinalEligible(score, challengesCompleted) || run.status === 'FINAL_CLAIMED' || run.status === 'EXPIRED') {
      throw new AppError('FINAL_NOT_ELIGIBLE', `Cần đạt ${POINTS.finalThreshold} điểm và hoàn thành đủ ${POINTS.totalChallenges} màn của lượt này.`);
    }

    const defs = [...(await rewardDefs(tx, campaign.id)).values()].filter((d) => d.sourceType === 'FINAL').sort((a, b) => a.sortOrder - b.sortOrder);
    const limitedIds = defs.filter((d) => d.quantity !== null).map((d) => d.id).sort();
    const inv = await tx.$queryRaw<{ id: string; reward_definition_id: string; remaining_quantity: number }[]>`
      SELECT id, reward_definition_id, remaining_quantity FROM reward_inventory
      WHERE reward_definition_id = ANY(${limitedIds}::uuid[]) ORDER BY id FOR UPDATE`;
    const remainingByDef = new Map(inv.map((r) => [r.reward_definition_id, r.remaining_quantity]));
    const accountHasFree = (await tx.freeRewardClaim.count({ where: { campaignId: campaign.id, userId: user.id } })) > 0;

    const candidates: DrawCandidate[] = defs.map((d) => ({
      code: d.code,
      weightBp: d.weightBp ?? 0,
      limited: d.quantity !== null,
      isFree: d.isFree,
      inStock: d.quantity === null || (remainingByDef.get(d.id) ?? 0) > 0,
    }));
    const weightErrors = validateWeights(candidates, TOTAL_WEIGHT_BP);
    if (weightErrors.length) throw new AppError('CAMPAIGN_NOT_ACTIVE', 'Cấu hình quà không hợp lệ.', { status: 503 });

    const draw = drawFinal(candidates, { accountHasFree, total: TOTAL_WEIGHT_BP }, rng);
    const prize = defs.find((d) => d.code === draw.code)!;
    const invRow = inv.find((r) => r.reward_definition_id === prize.id);
    if (prize.quantity !== null) {
      if (!invRow) throw new Error('inventory row missing');
      const updated = await tx.$executeRaw`UPDATE reward_inventory SET remaining_quantity = remaining_quantity - 1, updated_at = now() WHERE id = ${invRow.id}::uuid AND remaining_quantity > 0`;
      if (updated !== 1) throw new Error('inventory decrement failed'); // không thể xảy ra khi đang giữ khóa; rollback toàn bộ
    }
    const grant = await tx.rewardGrant.create({
      data: {
        campaignId: campaign.id,
        userId: user.id,
        runId,
        sourceType: 'FINAL',
        sourceKey: runId,
        rewardDefinitionId: prize.id,
        expiresAt: campaign.redeemUntil,
        drawAudit: {
          configVersion: CONFIG_VERSION,
          r1: draw.r1,
          r2: draw.r2,
          limitedAvailableWeight: draw.limitedAvailableWeight,
          availableLimited: draw.availableLimited,
          accountHasFree,
          remainingBefore: Object.fromEntries(defs.filter((d) => d.quantity !== null).map((d) => [d.code, remainingByDef.get(d.id) ?? 0])),
        },
      },
    });
    if (prize.isFree) await tx.freeRewardClaim.create({ data: { campaignId: campaign.id, userId: user.id, rewardGrantId: grant.id } });
    // Quà giảm ≥60%: gán ngay 1 mã riêng (hết mã → quà vẫn cấp, Admin nạp mã sau sẽ tự gán bù)
    const codeAssigned = asCodeMode(prize.codeMode) === 'UNIQUE' ? (await assignUniqueCode(tx, campaign.id, prize.code, grant.id)) !== null : null;
    await tx.gameRun.update({ where: { id: runId }, data: { status: 'FINAL_CLAIMED', finalClaimedAt: now } });
    await audit(tx, {
      actorType: 'USER',
      actorId: user.id,
      action: 'FINAL_REWARD_GRANTED',
      entityType: 'reward_grant',
      entityId: grant.id,
      after: { runId, code: prize.code, tier: prize.tier, configVersion: CONFIG_VERSION, inventoryDecremented: prize.quantity !== null, codeAssigned },
    });
    await track(tx, 'final_reward_granted', runId, user.id, { code: prize.code, tier: prize.tier });
    return { id: grant.id, isNew: true };
  });

  const grant = await prisma.rewardGrant.findUniqueOrThrow({ where: { id: grantId.id }, include: { definition: true, redemption: true } });
  return { alreadyClaimed: !grantId.isNew, reward: toPublicReward(grant, now, await codeContext(user, campaign.id)) };
}

type GrantWithDef = Awaited<ReturnType<typeof prisma.rewardGrant.findFirst>> & {
  definition: { code: string; name: string; tier: string; kind: string; conditions: string; codeMode: string };
  redemption: { state: string; orderRef: string | null; portalEmail: string | null; updatedAt: Date; operatorNote: string | null } | null;
};

export interface CodeContext {
  shared: Map<string, string>;
  /** Chủ quà đã xác minh tài khoản → được xem mã */
  reveal: boolean;
}

/** Ngữ cảnh hiển thị mã cho một người chơi: mã chung hiện hành + đã xác minh tài khoản chưa */
export async function codeContext(user: User, campaignId: string): Promise<CodeContext> {
  return { shared: await sharedCodes(prisma, campaignId), reveal: !verificationGap(user) };
}

export function toPublicReward(g: NonNullable<GrantWithDef>, now: Date, ctx: CodeContext): PublicReward {
  let status = g.status as PublicReward['status'];
  if (status === 'AVAILABLE' && g.expiresAt.getTime() <= now.getTime()) status = 'EXPIRED';
  const code = visibleCode(g, g.definition, ctx);
  return {
    id: g.id,
    code: g.definition.code,
    name: g.definition.name,
    tier: g.definition.tier,
    kind: g.definition.kind,
    source: g.sourceType,
    sourceKey: g.sourceKey,
    status,
    conditions: g.definition.conditions,
    grantedAt: g.grantedAt.toISOString(),
    expiresAt: g.expiresAt.toISOString(),
    voucherCode: code.voucherCode,
    codeMode: asCodeMode(g.definition.codeMode),
    codeStatus: code.codeStatus,
    needsPortal: requiresPortal(g.definition.kind),
    redemption: g.redemption
      ? {
          state: g.redemption.state,
          orderRef: g.redemption.orderRef,
          portalEmail: g.redemption.portalEmail,
          updatedAt: g.redemption.updatedAt.toISOString(),
          operatorNote: g.redemption.operatorNote,
        }
      : null,
  };
}

export async function listRewards(user: User, now: Date): Promise<PublicReward[]> {
  const campaign = await getCampaign();
  const grants = await prisma.rewardGrant.findMany({
    where: { campaignId: campaign.id, userId: user.id },
    include: { definition: true, redemption: true },
    orderBy: { grantedAt: 'desc' },
  });
  const ctx = await codeContext(user, campaign.id);
  return grants.map((g) => toPublicReward(g, now, ctx));
}

export interface TreasureInfo {
  eligible: boolean;
  claimed: PublicReward | null;
  score: number;
  challengesCompleted: number;
  /** Tài khoản đang rà soát → kho quà tạm khóa (không bốc thăm) */
  underReview: boolean;
  accountHasFree: boolean;
  dataAt: string;
  /** KHÔNG có số lượng/tồn kho (quyết định 17/12/2026: không hiển thị số lượng cho người chơi) */
  prizes: { code: string; name: string; tier: string; limited: boolean; soldOut: boolean; baseProbability: number; currentProbability: number; conditions: string }[];
}

/** Thông tin kho báu: bảng quà, tồn kho thật (server), xác suất ban đầu + hiện tại. Không cấp quà. */
export async function treasureInfo(user: User, runId: string, now: Date): Promise<TreasureInfo> {
  const campaign = await getCampaign();
  const run = await prisma.gameRun.findFirst({ where: { id: runId, userId: user.id, campaignId: campaign.id } });
  if (!run) throw new AppError('NOT_FOUND', 'Không tìm thấy lượt chơi.');
  const [participant, challengesCompleted, claimed, freeCount] = await Promise.all([
    prisma.campaignUser.findUnique({ where: { campaignId_userId: { campaignId: campaign.id, userId: user.id } }, select: { status: true } }),
    prisma.pointEvent.count({ where: { campaignId: campaign.id, userId: user.id, sourceType: 'CHALLENGE_COMPLETE', runId } }),
    prisma.rewardGrant.findFirst({ where: { runId, sourceType: 'FINAL' }, include: { definition: true, redemption: true } }),
    prisma.freeRewardClaim.count({ where: { campaignId: campaign.id, userId: user.id } }),
  ]);
  const prizes = await publicPrizeTable(campaign.id, freeCount > 0);
  const score = runScore(challengesCompleted);
  return {
    eligible: !claimed && isFinalEligible(score, challengesCompleted),
    claimed: claimed ? toPublicReward(claimed, now, await codeContext(user, campaign.id)) : null,
    score,
    challengesCompleted,
    underReview: (participant?.status ?? 'ACTIVE') !== 'ACTIVE',
    accountHasFree: freeCount > 0,
    dataAt: new Date().toISOString(),
    prizes,
  };
}

export async function publicPrizeTable(campaignId: string, accountHasFree = false): Promise<TreasureInfo['prizes']> {
  const defs = [...(await rewardDefs(prisma, campaignId)).values()].filter((d) => d.sourceType === 'FINAL').sort((a, b) => a.sortOrder - b.sortOrder);
  const inv = await prisma.rewardInventory.findMany({ where: { rewardDefinitionId: { in: defs.map((d) => d.id) } } });
  const rem = new Map(inv.map((i) => [i.rewardDefinitionId, i.remainingQuantity]));
  const cands: DrawCandidate[] = defs.map((d) => ({
    code: d.code,
    weightBp: d.weightBp ?? 0,
    limited: d.quantity !== null,
    isFree: d.isFree,
    inStock: d.quantity === null || (rem.get(d.id) ?? 0) > 0,
  }));
  const probs = currentProbabilities(cands, { accountHasFree, total: TOTAL_WEIGHT_BP });
  return defs.map((d) => ({
    code: d.code,
    name: d.name,
    tier: d.tier,
    limited: d.quantity !== null,
    soldOut: d.quantity !== null && (rem.get(d.id) ?? 0) <= 0,
    baseProbability: (d.weightBp ?? 0) / TOTAL_WEIGHT_BP,
    currentProbability: probs[d.code] ?? 0,
    conditions: d.conditions,
  }));
}

/**
 * Gửi yêu cầu nhận/sử dụng quà vào hàng đợi admin (chưa có billing API — §7.3).
 * Trạng thái là REDEEMING/PENDING, KHÔNG phải REDEEMED. Mỗi mã đơn hàng chỉ dùng một quyền lợi (REDEEM-02).
 * Quà cấp vào Portal: BẮT BUỘC email tài khoản Portal; yêu cầu ở trạng thái "Chờ xác minh" (PENDING) cho tới khi
 * nhân sự InterData đối soát — game KHÔNG tự xác minh tài khoản Portal.
 */
export async function requestRedemption(user: User, grantId: string, input: { orderRef?: string; note?: string; portalEmail?: string }, now: Date): Promise<PublicReward> {
  const campaign = await getCampaign();
  if (campaign.state === 'PAUSED') throw new AppError('CAMPAIGN_PAUSED', campaign.publicNotice ?? 'Chương trình đang tạm dừng.', { status: 503, retryable: true });
  const gap = verificationGap(user); // dùng quà cần tài khoản đã xác minh (chặn tài khoản ảo)
  if (gap) throw new AppError(gap.code, gap.message);
  const orderRef = input.orderRef?.trim().toUpperCase() || null;
  const g = await prisma.rewardGrant.findFirst({ where: { id: grantId, userId: user.id, campaignId: campaign.id }, include: { definition: true, redemption: true } });
  if (!g) throw new AppError('NOT_FOUND', 'Không tìm thấy phần quà.');
  if (g.expiresAt.getTime() <= now.getTime()) throw new AppError('REWARD_EXPIRED', 'Phần quà đã hết hạn sử dụng.');
  if (g.definition.kind === 'ACCESS') throw new AppError('REWARD_NOT_REDEEMABLE', 'Phần quà này không cần đổi.');
  if (asCodeMode(g.definition.codeMode) !== 'NONE') throw new AppError('REWARD_NOT_REDEEMABLE', 'Quà này dùng mã voucher: nhập mã khi đặt hàng trên InterData, không cần gửi yêu cầu.');
  const needsPortal = requiresPortal(g.definition.kind);
  const portalEmail = needsPortal ? (input.portalEmail ?? null) : null;
  if (needsPortal && !portalEmail) throw new AppError('VALIDATION_FAILED', 'Vui lòng nhập email tài khoản Portal InterData để nhận quà này.');
  if (g.status !== 'AVAILABLE') {
    if (g.redemption) return toPublicReward(g, now, await codeContext(user, campaign.id)); // idempotent
    throw new AppError('REWARD_NOT_REDEEMABLE', 'Phần quà không ở trạng thái có thể sử dụng.');
  }
  await withTx(async (tx) => {
    const rows = await tx.$queryRaw<{ status: string }[]>`SELECT status::text AS status FROM reward_grants WHERE id = ${g.id}::uuid FOR UPDATE`;
    if (rows[0]?.status !== 'AVAILABLE') return;
    if (orderRef) {
      const clash = await tx.redemption.findFirst({ where: { campaignId: campaign.id, orderRef, NOT: { rewardGrantId: g.id } }, select: { id: true } });
      if (clash) throw new AppError('ORDER_NOT_ELIGIBLE', 'Mỗi đơn hàng chỉ áp dụng tối đa một quyền lợi sự kiện. Mã đơn này đã được dùng cho quà khác.');
    }
    const existing = await tx.redemption.findUnique({ where: { rewardGrantId: g.id } });
    if (existing) {
      await tx.redemption.update({
        where: { id: existing.id },
        data: { state: 'PENDING', orderRef, portalEmail, verifiedAt: null, verifiedBy: null, userNote: input.note ?? null, attempts: { increment: 1 }, operatorNote: null },
      });
    } else {
      await tx.redemption.create({ data: { campaignId: campaign.id, rewardGrantId: g.id, userId: user.id, orderRef, portalEmail, userNote: input.note ?? null } });
    }
    await tx.rewardGrant.update({ where: { id: g.id }, data: { status: 'REDEEMING' } });
    await audit(tx, { actorType: 'USER', actorId: user.id, action: 'REDEMPTION_REQUESTED', entityType: 'reward_grant', entityId: g.id, after: { orderRef, portalEmailProvided: !!portalEmail } });
    await track(tx, 'reward_redemption_requested', g.id, user.id, { code: g.definition.code });
  }).catch((e: unknown) => {
    // Hai yêu cầu đồng thời cùng mã đơn → unique (campaign_id, order_ref) chặn ở DB
    if ((e as { code?: string }).code === 'P2002') throw new AppError('ORDER_NOT_ELIGIBLE', 'Mỗi đơn hàng chỉ áp dụng tối đa một quyền lợi sự kiện.');
    throw e;
  });
  const updated = await prisma.rewardGrant.findUniqueOrThrow({ where: { id: g.id }, include: { definition: true, redemption: true } });
  return toPublicReward(updated, now, await codeContext(user, campaign.id));
}

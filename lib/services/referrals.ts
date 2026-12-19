import 'server-only';
import type { User } from '@/lib/generated/prisma/client';
import { prisma, type Tx } from '@/lib/db';
import { POINTS, REFERRAL } from '@/lib/campaign/definition';
import { getCampaign } from '@/lib/campaign/service';
import { audit, track } from '@/lib/server/audit';
import { lockParticipant, withTx } from '@/lib/server/tx';
import { verificationGap } from '@/lib/auth/session';
import { deviceHashesOf, recordSignal } from '@/lib/security/risk';
import { REFERRAL_BURST_MIN, REFERRAL_BURST_WINDOW_MS, REFERRAL_VELOCITY_PER_HOUR } from '@/lib/security/risk-rules';

export const REF_COOKIE = 'dq_ref';
export const REFERRAL_CODE_RE = /^[A-HJ-NP-Z2-9]{8}$/;

export interface RefAttribution {
  code: string;
  /** thời điểm gắn referral (ms) */
  at: number;
}

export async function verifiedInviterForCode(campaignId: string, referralCode: string): Promise<{ userId: string } | null> {
  return prisma.campaignUser.findFirst({
    where: { campaignId, referralCode, user: { verifiedAt: { not: null }, emailVerifiedAt: { not: null } } },
    select: { userId: true },
  });
}

/**
 * Gọi khi đăng nhập thành công. Ghi nhận referral chỉ khi:
 * - có attribution hợp lệ (cookie ký, first-touch — giữ nguyên qua đăng ký thủ công lẫn chuyển hướng Google);
 * - tài khoản Game VỪA ĐƯỢC TẠO trong lần đăng nhập này (tài khoản đã tồn tại đăng nhập lại / đăng ký lại → không tính);
 * - tài khoản tạo SAU thời điểm gắn referral và trong thời gian chiến dịch; chương trình chưa kết thúc;
 * - không tự giới thiệu. Một người được mời chỉ thuộc về một người giới thiệu (unique campaign+invitee).
 * Chỉ GHI NHẬN (PENDING/VERIFIED) — không cộng thưởng. Thưởng chỉ khi người được mời xác minh tài khoản (Google / link email) + xong đủ 3 màn đầu (REFERRAL.qualifyingLevels).
 */
export async function recordReferralOnLogin(user: User, isNewUser: boolean, attribution: RefAttribution | null, now: Date): Promise<void> {
  const campaign = await getCampaign();
  // Cập nhật trạng thái xác thực cho referral đã có
  if (!verificationGap(user)) {
    await prisma.referral.updateMany({
      where: { campaignId: campaign.id, inviteeId: user.id, status: 'PENDING' },
      data: { status: 'VERIFIED', verifiedAt: now },
    });
  }
  if (!attribution || !REFERRAL_CODE_RE.test(attribution.code)) return;
  if (now.getTime() >= campaign.endAt.getTime()) return;
  if (!isNewUser) return; // tài khoản đã tồn tại — không ghi nhận (REF-03)
  const inviter = await verifiedInviterForCode(campaign.id, attribution.code);
  if (!inviter || inviter.userId === user.id) return;

  // Thời điểm tạo tài khoản Game
  const createdAt = user.firstSeenAt;
  let status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REVIEW' = verificationGap(user) ? 'PENDING' : 'VERIFIED';
  let reviewReason: string | null = null;
  if (createdAt.getTime() < attribution.at - 60_000 || createdAt.getTime() < campaign.startAt.getTime() || createdAt.getTime() >= campaign.endAt.getTime()) {
    status = 'REJECTED';
    reviewReason = 'NOT_NEW_ACCOUNT';
  }
  const { count } = await prisma.referral.createMany({
    data: [
      {
        campaignId: campaign.id,
        inviterId: inviter.userId,
        inviteeId: user.id,
        status,
        attributedAt: new Date(attribution.at),
        verifiedAt: status === 'VERIFIED' ? now : null,
        reviewReason,
      },
    ],
    skipDuplicates: true,
  });
  if (count > 0) await audit(prisma, { actorType: 'SYSTEM', action: 'REFERRAL_ATTRIBUTED', entityType: 'user', entityId: user.id, after: { inviter: inviter.userId, status, reviewReason } });
}

/** Cấp một lượt bổ sung khi đủ mốc. Khóa unique theo (campaign, user, source, batch) chống cấp trùng. */
export async function grantExtraRuns(tx: Tx, campaignId: string, inviterId: string): Promise<number> {
  const qualified = await tx.referral.count({ where: { campaignId, inviterId, status: 'QUALIFIED' } });
  if (qualified < REFERRAL.perExtraRun) return 0;
  const { count } = await tx.runGrant.createMany({
    data: [{ campaignId, userId: inviterId, source: 'REFERRAL', batch: 1 }],
    skipDuplicates: true,
  });
  if (count > 0) {
    await audit(tx, { actorType: 'SYSTEM', action: 'RUN_GRANT_REFERRAL', entityType: 'user', entityId: inviterId, after: { qualified, entitled: 1, newGrants: count } });
    await track(tx, 'extra_run_granted', `${inviterId}:1`, inviterId, { entitled: 1 });
  }
  return count;
}

export interface ReferralRisk {
  sameDevice: boolean;
  clusterSize: number;
  inviterVelocity: number;
  burst: number;
  inviterStatus: string;
  inviteeStatus: string;
}

/**
 * Phân tích đồ thị referral (V2 §5). KHÔNG dùng IP làm căn cứ. Ghi tín hiệu rủi ro cho người mời; trả về dữ kiện để quyết định.
 * - sameDevice: người được mời từng đăng nhập trên thiết bị của người mời.
 * - clusterSize: số người được mời KHÁC của cùng người mời dùng chung thiết bị với người được mời này.
 * - inviterVelocity: số referral QUALIFIED trong 1 giờ gần nhất.
 * - burst: số tài khoản được mời của người mời được tạo trong cửa sổ 10 phút quanh tài khoản này.
 */
async function analyzeReferral(campaignId: string, ref: { id: string; inviterId: string; inviteeId: string }, now: Date): Promise<ReferralRisk> {
  const [inviterDevices, inviteeDevices, siblings, velocity, statuses, invitee] = await Promise.all([
    deviceHashesOf(prisma, ref.inviterId),
    deviceHashesOf(prisma, ref.inviteeId),
    prisma.referral.findMany({ where: { campaignId, inviterId: ref.inviterId, NOT: { inviteeId: ref.inviteeId } }, select: { inviteeId: true }, take: 500 }),
    prisma.referral.count({ where: { campaignId, inviterId: ref.inviterId, status: 'QUALIFIED', qualifiedAt: { gte: new Date(now.getTime() - 3_600_000) } } }),
    prisma.campaignUser.findMany({ where: { campaignId, userId: { in: [ref.inviterId, ref.inviteeId] } }, select: { userId: true, status: true } }),
    prisma.user.findUnique({ where: { id: ref.inviteeId }, select: { firstSeenAt: true } }),
  ]);
  const sameDevice = [...inviteeDevices].some((d) => inviterDevices.has(d));
  let clusterSize = 0;
  if (inviteeDevices.size > 0 && siblings.length > 0) {
    const shared = await prisma.session.findMany({
      where: { userId: { in: siblings.map((s) => s.inviteeId) }, deviceHash: { in: [...inviteeDevices] } },
      distinct: ['userId'],
      select: { userId: true },
    });
    clusterSize = shared.length;
  }
  let burst = 0;
  if (invitee && siblings.length > 0) {
    const t = invitee.firstSeenAt.getTime();
    burst = await prisma.user.count({
      where: {
        id: { in: siblings.map((s) => s.inviteeId) },
        firstSeenAt: { gte: new Date(t - REFERRAL_BURST_WINDOW_MS), lte: new Date(t + REFERRAL_BURST_WINDOW_MS) },
      },
    });
  }
  const st = (id: string) => statuses.find((s) => s.userId === id)?.status ?? 'ACTIVE';
  const risk: ReferralRisk = { sameDevice, clusterSize, inviterVelocity: velocity, burst, inviterStatus: st(ref.inviterId), inviteeStatus: st(ref.inviteeId) };

  if (sameDevice) await recordSignal(prisma, { campaignId, userId: ref.inviterId, kind: 'REFERRAL_SAME_DEVICE', dedupeKey: ref.id, details: { referralId: ref.id } });
  if (clusterSize >= 2) await recordSignal(prisma, { campaignId, userId: ref.inviterId, kind: 'REFERRAL_CLUSTER', dedupeKey: ref.id, details: { referralId: ref.id, clusterSize } });
  if (velocity >= REFERRAL_VELOCITY_PER_HOUR) await recordSignal(prisma, { campaignId, userId: ref.inviterId, kind: 'REFERRAL_VELOCITY', dedupeKey: `${ref.inviterId}:${Math.floor(now.getTime() / 3_600_000)}`, details: { velocity } });
  if (burst >= REFERRAL_BURST_MIN) await recordSignal(prisma, { campaignId, userId: ref.inviterId, kind: 'REFERRAL_BURST', dedupeKey: ref.id, details: { burst } });
  return risk;
}

/**
 * Quyết định cho MỘT referral. Chỉ dựa trên tín hiệu mạnh — không bao giờ chỉ vì chung IP hay chơi nhanh.
 * Trả về lý do REVIEW, hoặc null nếu được tính.
 */
export function referralDecision(r: ReferralRisk): string | null {
  if (r.inviterStatus !== 'ACTIVE') return 'INVITER_UNDER_REVIEW';
  if (r.inviteeStatus !== 'ACTIVE') return 'INVITEE_UNDER_REVIEW';
  if (r.sameDevice) return 'SAME_DEVICE_AS_INVITER';
  if (r.clusterSize >= 2) return 'INVITEE_DEVICE_CLUSTER';
  if (r.inviterVelocity >= REFERRAL_VELOCITY_PER_HOUR) return 'INVITER_VELOCITY';
  // r.burst (nhiều tài khoản tạo sát nhau) chỉ là TÍN HIỆU cộng vào điểm rủi ro tài khoản — một mình không đủ để rà soát
  // (ví dụ trưởng nhóm mời cả phòng đăng ký cùng lúc là hợp lệ).
  return null;
}

/** Người được mời đã hoàn thành ĐỦ REFERRAL.qualifyingLevels màn đầu (mọi minigame) trong CÙNG một lượt bất kỳ */
async function qualifyingLevelsCompleted(campaignId: string, inviteeId: string): Promise<boolean> {
  const rows = await prisma.challengeProgress.groupBy({
    by: ['runId'],
    where: { level: { lte: REFERRAL.qualifyingLevels }, stage: { lte: POINTS.challengesPerLevel }, status: 'COMPLETED', run: { userId: inviteeId, campaignId } },
    _count: { _all: true },
  });
  return rows.some((r) => r._count._all >= REFERRAL.qualifyingLevels * POINTS.challengesPerLevel);
}

/**
 * Người được mời hoàn thành đủ 3 màn đầu → referral QUALIFIED (hoặc REVIEW nếu có tín hiệu mạnh) và cấp lượt cho người mời.
 * Điều kiện: tài khoản Game MỚI (kiểm tra lúc ghi nhận), đã xác minh tài khoản,
 * hoàn thành đủ REFERRAL.qualifyingLevels màn đầu trong một lượt, qua kiểm tra chống gian lận. Idempotent; chạy lại an toàn (retry/đồng thời).
 */
export async function tryQualifyReferralForInvitee(inviteeId: string, now: Date): Promise<void> {
  const campaign = await getCampaign();
  if (now.getTime() >= campaign.endAt.getTime()) return;
  const ref = await prisma.referral.findUnique({ where: { campaignId_inviteeId: { campaignId: campaign.id, inviteeId } } });
  if (!ref || (ref.status !== 'VERIFIED' && ref.status !== 'PENDING')) return;
  const invitee = await prisma.user.findUnique({ where: { id: inviteeId } });
  if (!invitee || verificationGap(invitee)) return; // chưa xác thực đủ → giữ PENDING
  if (!(await qualifyingLevelsCompleted(campaign.id, inviteeId))) return;

  const risk = await analyzeReferral(campaign.id, ref, now);
  await withTx(async (tx) => {
    const inviterLock = await lockParticipant(tx, campaign.id, ref.inviterId);
    if (!inviterLock) return;
    const rows = await tx.$queryRaw<{ status: string }[]>`SELECT status::text AS status FROM referrals WHERE id = ${ref.id}::uuid FOR UPDATE`;
    const current = rows[0]?.status;
    if (current !== 'VERIFIED' && current !== 'PENDING') return;
    const reason = referralDecision({ ...risk, inviterStatus: inviterLock.status });
    if (reason) {
      await tx.referral.update({ where: { id: ref.id }, data: { status: 'REVIEW', reviewReason: reason, signals: risk as unknown as object, verifiedAt: ref.verifiedAt ?? now } });
      await tx.fraudReview.create({ data: { campaignId: campaign.id, userId: ref.inviterId, reasonCode: `REFERRAL_${reason}`, details: { referralId: ref.id, inviteeId } } });
      await audit(tx, { actorType: 'SYSTEM', action: 'REFERRAL_REVIEW', entityType: 'referral', entityId: ref.id, after: { reason } });
      return;
    }
    await tx.referral.update({ where: { id: ref.id }, data: { status: 'QUALIFIED', qualifiedAt: now, verifiedAt: ref.verifiedAt ?? now, signals: risk as unknown as object } });
    await audit(tx, { actorType: 'SYSTEM', action: 'REFERRAL_QUALIFIED', entityType: 'referral', entityId: ref.id });
    await track(tx, 'referral_qualified', ref.id, ref.inviterId);
    await grantExtraRuns(tx, campaign.id, ref.inviterId);
  });
}

/** Đối soát: các referral của inviter mà invitee đã đủ điều kiện nhưng chưa được xét (ví dụ lỗi mạng giữa chừng) */
export async function reconcileInviter(inviterId: string, now: Date): Promise<void> {
  const campaign = await getCampaign();
  const pending = await prisma.referral.findMany({
    where: { campaignId: campaign.id, inviterId, status: { in: ['PENDING', 'VERIFIED'] } },
    select: { inviteeId: true },
    take: 200,
  });
  for (const r of pending) await tryQualifyReferralForInvitee(r.inviteeId, now);
}

export interface ReferralSummary {
  code: string | null;
  qualified: number;
  pending: number;
  review: number;
  rejected: number;
  extraRunsEarned: number;
  progressToNext: number;
  history: { id: string; invitee: string; status: string; createdAt: string; qualifiedAt: string | null }[];
}

function maskName(name: string | null, id: string): string {
  if (!name) return `Người chơi …${id.slice(-4)}`;
  const trimmed = name.trim();
  if (trimmed.length <= 2) return `${trimmed[0] ?? ''}*`;
  return `${trimmed.slice(0, 2)}${'*'.repeat(Math.min(4, trimmed.length - 2))}`;
}

export async function referralSummary(user: User, referralCode: string): Promise<ReferralSummary> {
  const campaign = await getCampaign();
  const [groups, extra, history] = await Promise.all([
    prisma.referral.groupBy({ by: ['status'], where: { campaignId: campaign.id, inviterId: user.id }, _count: true }),
    prisma.runGrant.findFirst({ where: { campaignId: campaign.id, userId: user.id, source: 'REFERRAL' }, select: { id: true } }),
    prisma.referral.findMany({ where: { campaignId: campaign.id, inviterId: user.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
  ]);
  const count = (s: string) => groups.find((g) => g.status === s)?._count ?? 0;
  const invitees = await prisma.user.findMany({ where: { id: { in: history.map((h) => h.inviteeId) } }, select: { id: true, displayName: true } });
  const nameOf = new Map(invitees.map((u) => [u.id, u.displayName]));
  const qualified = count('QUALIFIED');
  return {
    code: verificationGap(user) ? null : referralCode,
    qualified,
    pending: count('PENDING') + count('VERIFIED'),
    review: count('REVIEW'),
    rejected: count('REJECTED'),
    extraRunsEarned: extra ? 1 : 0,
    progressToNext: extra ? REFERRAL.perExtraRun : Math.min(qualified, REFERRAL.perExtraRun),
    history: history.map((h) => ({
      id: h.id,
      invitee: maskName(nameOf.get(h.inviteeId) ?? null, h.inviteeId),
      status: h.status,
      createdAt: h.createdAt.toISOString(),
      qualifiedAt: h.qualifiedAt?.toISOString() ?? null,
    })),
  };
}

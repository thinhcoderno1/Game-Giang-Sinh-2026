import 'server-only';
import { prisma, type Tx } from '@/lib/db';
import { audit } from '@/lib/server/audit';
import { DEVICE_SHARED_MIN, IP_CROWD_MIN, SIGNALS, assessRisk, type SignalKind } from './risk-rules';

type Db = Tx | typeof prisma;

/**
 * Ghi tín hiệu rủi ro (append-only, chống trùng bằng dedupeKey) và cập nhật điểm rủi ro của người chơi.
 * Khi đủ điều kiện rà soát (≥ REVIEW_SCORE và ≥ 2 nhóm tín hiệu mạnh) → participant chuyển REVIEW + mở FraudReview.
 * REVIEW KHÔNG khóa chơi, KHÔNG đổi tỷ lệ quà; chỉ tạm giữ referral/quà cho tới khi admin rà soát.
 */
export async function recordSignal(
  db: Db,
  input: { campaignId: string; userId: string; kind: SignalKind; dedupeKey: string; details?: Record<string, unknown> },
): Promise<boolean> {
  const def = SIGNALS[input.kind];
  const { count } = await db.riskSignal.createMany({
    data: [{ campaignId: input.campaignId, userId: input.userId, kind: input.kind, weight: def.weight, dedupeKey: `${input.kind}:${input.dedupeKey}`, details: (input.details ?? {}) as object }],
    skipDuplicates: true,
  });
  if (count > 0) await refreshRisk(db, input.campaignId, input.userId);
  return count > 0;
}

export async function refreshRisk(db: Db, campaignId: string, userId: string): Promise<void> {
  const rows = await db.riskSignal.findMany({ where: { campaignId, userId }, select: { kind: true, weight: true } });
  const a = assessRisk(rows);
  await db.campaignUser.updateMany({ where: { campaignId, userId }, data: { riskScore: a.score } });
  if (!a.review) return;
  // Chỉ chuyển ACTIVE → REVIEW (không đụng BLOCKED; không mở lại REVIEW đã được admin xử lý trừ khi có tín hiệu mới)
  const moved = await db.campaignUser.updateMany({ where: { campaignId, userId, status: 'ACTIVE' }, data: { status: 'REVIEW' } });
  if (moved.count === 0) return;
  const open = await db.fraudReview.count({ where: { campaignId, userId, state: 'OPEN', reasonCode: 'RISK_MULTI_SIGNAL' } });
  if (open === 0) {
    await db.fraudReview.create({ data: { campaignId, userId, reasonCode: 'RISK_MULTI_SIGNAL', details: { score: a.score, byCategory: a.byCategory } } });
  }
  await audit(db, { actorType: 'SYSTEM', action: 'RISK_REVIEW_OPENED', entityType: 'user', entityId: userId, after: { score: a.score, categories: a.strongCategories } });
}

/**
 * Tín hiệu lúc đăng nhập: thiết bị dùng chung nhiều tài khoản. Không chặn đăng nhập.
 * Lịch sử thiết bị lấy từ bảng sessions (đăng xuất chỉ làm hết hạn phiên, không xóa — để còn dữ liệu đối soát).
 */
export async function recordLoginSignals(campaignId: string, userId: string, ctx: { deviceHash: string | null; ipHash?: string | null }, now: Date): Promise<void> {
  if (ctx.deviceHash) {
    const users = await prisma.session.findMany({ where: { deviceHash: ctx.deviceHash }, distinct: ['userId'], select: { userId: true }, take: 50 });
    if (users.length >= DEVICE_SHARED_MIN) {
      const participants = await prisma.campaignUser.findMany({ where: { campaignId, userId: { in: users.map((u) => u.userId) } }, select: { userId: true } });
      for (const p of participants) {
        await recordSignal(prisma, { campaignId, userId: p.userId, kind: 'DEVICE_SHARED', dedupeKey: `${p.userId}:${ctx.deviceHash}`, details: { accounts: users.length } });
      }
    }
  }
  if (ctx.ipHash) {
    const since = new Date(now.getTime() - 24 * 3600_000);
    const users = await prisma.session.findMany({ where: { ipHash: ctx.ipHash, createdAt: { gte: since } }, distinct: ['userId'], select: { userId: true }, take: 200 });
    if (users.length >= IP_CROWD_MIN) {
      await recordSignal(prisma, { campaignId, userId, kind: 'IP_CROWD', dedupeKey: `${userId}:${ctx.ipHash}`, details: { accounts: users.length } });
    }
  }
}

/** Tập deviceHash từng dùng của một tài khoản */
export async function deviceHashesOf(db: Db, userId: string): Promise<Set<string>> {
  const rows = await db.session.findMany({ where: { userId, deviceHash: { not: null } }, select: { deviceHash: true }, take: 50, orderBy: { createdAt: 'desc' } });
  return new Set(rows.map((r) => r.deviceHash!).filter(Boolean));
}

import 'server-only';
import { prisma, type Tx } from '@/lib/db';
import { CONFIG_VERSION, POINTS } from '@/lib/campaign/definition';
import { FINAL_LIMITED_TOTAL, FINAL_REWARDS, TOTAL_WEIGHT_BP } from '@/lib/campaign/final-rewards';
import { getCampaign } from '@/lib/campaign/service';
import { levelsCompletedFrom, runScore } from '@/lib/points/rules';
import { currentProbabilities, validateWeights } from '@/lib/rewards/draw';
import { SIGNALS, type SignalDef } from '@/lib/security/risk-rules';
import { audit } from '@/lib/server/audit';
import { AppError } from '@/lib/server/errors';
import { lockParticipant, withTx } from '@/lib/server/tx';
import { finalRewardInventory } from '@/lib/services/reward-defs';
import { grantExtraRuns } from '@/lib/services/referrals';
import { CAN_OPERATE, CAN_READ, assertRole, maskAccount, type AdminActor } from './rbac';
import { requiresPortal } from '@/lib/rewards/portal';
import { issueToken } from '@/lib/auth/tokens';
import { getEnv } from '@/lib/env';

/** Link đặt lại mật khẩu do admin cấp (hỗ trợ thủ công khi chưa có SMTP): hạn 24 giờ, dùng 1 lần */
export const ADMIN_RESET_TTL_MS = 24 * 3600_000;

export async function listFinalPrizeOdds(actor: AdminActor | null) {
  assertRole(actor, CAN_READ);
  const campaign = await getCampaign();
  const rewards = await finalRewardInventory(campaign.id);
  const candidates = rewards.map((reward) => ({
    code: reward.code,
    weightBp: reward.weightBp ?? 0,
    limited: reward.quantity !== null,
    isFree: reward.isFree,
    inStock: reward.quantity === null || (reward.inventory?.remainingQuantity ?? 0) > 0,
  }));
  const probabilities = currentProbabilities(candidates, { accountHasFree: false, total: TOTAL_WEIGHT_BP });
  return rewards.map((reward) => ({
    code: reward.code,
    name: reward.name,
    initial: reward.inventory?.initialQuantity ?? reward.quantity,
    remaining: reward.quantity === null ? null : (reward.inventory?.remainingQuantity ?? 0),
    baseProbability: (reward.weightBp ?? 0) / TOTAL_WEIGHT_BP,
    currentProbability: probabilities[reward.code] ?? 0,
  }));
}

/**
 * Hỗ trợ "Quên mật khẩu" thủ công: nhân sự xác minh người yêu cầu NGOÀI hệ thống (qua kênh hỗ trợ) rồi tạo link.
 * Link chỉ hiển thị một lần cho admin; DB chỉ lưu SHA-256. Link cũ chưa dùng bị vô hiệu. Audit không ghi token.
 * Đặt lại bằng link này KHÔNG được coi là xác minh tài khoản (admin trao link, không chứng minh sở hữu email).
 */
export async function createPasswordResetLink(actor: AdminActor | null, userId: string, reason: string): Promise<{ url: string; expiresAt: string; email: string }> {
  assertRole(actor, CAN_OPERATE);
  const why = reason.trim();
  if (why.length < 3) throw new AppError('VALIDATION_FAILED', 'Vui lòng nhập lý do / mã phiếu hỗ trợ.');
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.email) throw new AppError('NOT_FOUND', 'Không tìm thấy tài khoản có email.');
  if (user.accountStatus !== 'ACTIVE') throw new AppError('ACCOUNT_BLOCKED', 'Tài khoản đang bị khóa.');
  const token = await issueToken(user.id, 'PASSWORD_RESET', { via: 'admin', by: actor.id }, ADMIN_RESET_TTL_MS);
  await audit(prisma, { actorType: 'ADMIN', actorId: actor.id, action: 'ADMIN_PASSWORD_RESET_LINK', entityType: 'user', entityId: user.id, reason: why });
  const url = new URL(`/dat-lai-mat-khau?token=${encodeURIComponent(token)}`, getEnv().APP_BASE_URL).href;
  return { url, expiresAt: new Date(Date.now() + ADMIN_RESET_TTL_MS).toISOString(), email: user.email };
}

export const PAGE_SIZE = 50;
export const MAX_PAGE = 100;

function reasonRequired(reason: string | undefined | null): string {
  const r = (reason ?? '').trim();
  if (r.length < 3) throw new AppError('VALIDATION_FAILED', 'Vui lòng nhập lý do (ít nhất 3 ký tự).');
  return r.slice(0, 500);
}

function pageArgs(page: number | undefined, size: number | undefined) {
  const take = Math.min(MAX_PAGE, Math.max(1, size ?? PAGE_SIZE));
  const p = Math.max(1, Math.floor(page ?? 1));
  return { take, skip: (p - 1) * take, page: p };
}

function msToSec(ms: number | null | undefined): number | null {
  return ms === null || ms === undefined ? null : Math.round(Number(ms) / 1000);
}

/** Nhãn tiếng Việt của tín hiệu rủi ro (kind lạ → giữ nguyên mã) */
export function signalLabel(kind: string): string {
  return (SIGNALS as Record<string, SignalDef>)[kind]?.label ?? kind;
}

export interface RiskSignalView {
  id: string;
  kind: string;
  label: string;
  weight: number;
  details: unknown;
  createdAt: Date;
}

export interface ChallengeStat {
  level: number;
  stage: number;
  engines: string;
  started: number;
  completed: number;
  medianSolveMs: number | null;
}

/** Thống kê hoàn thành từng minigame (màn × thử thách) từ challenge_progress; lọc theo thời điểm bắt đầu nếu có */
async function challengeStats(campaignId: string, range: { gte?: Date; lt?: Date }): Promise<ChallengeStat[]> {
  const gte = range.gte ?? null;
  const lt = range.lt ?? null;
  const rows = await prisma.$queryRaw<{ level: number; stage: number; engines: string | null; started: bigint; completed: bigint; median_ms: number | null }[]>`
    SELECT cp.level, cp.stage,
           string_agg(DISTINCT cp.engine, '|') AS engines,
           COUNT(*) AS started,
           COUNT(*) FILTER (WHERE cp.status = 'COMPLETED') AS completed,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY cp.solve_ms) FILTER (WHERE cp.status = 'COMPLETED' AND cp.solve_ms IS NOT NULL) AS median_ms
    FROM challenge_progress cp JOIN game_runs gr ON gr.id = cp.run_id
    WHERE gr.campaign_id = ${campaignId}::uuid
      AND (${gte}::timestamptz IS NULL OR cp.started_at >= ${gte}::timestamptz)
      AND (${lt}::timestamptz IS NULL OR cp.started_at < ${lt}::timestamptz)
    GROUP BY cp.level, cp.stage ORDER BY cp.level, cp.stage`;
  return rows.map((r) => ({
    level: r.level,
    stage: r.stage,
    engines: r.engines ?? '',
    started: Number(r.started),
    completed: Number(r.completed),
    medianSolveMs: r.median_ms === null ? null : Math.round(Number(r.median_ms)),
  }));
}

/** Tín hiệu rủi ro gần nhất của các tài khoản (tối đa `perUser` mỗi người) */
async function recentSignals(campaignId: string, userIds: string[], perUser: number): Promise<Map<string, RiskSignalView[]>> {
  const out = new Map<string, RiskSignalView[]>();
  if (userIds.length === 0) return out;
  const rows = await prisma.$queryRaw<{ id: string; user_id: string; kind: string; weight: number; details: unknown; created_at: Date }[]>`
    SELECT id, user_id, kind, weight, details, created_at FROM (
      SELECT rs.*, ROW_NUMBER() OVER (PARTITION BY rs.user_id ORDER BY rs.created_at DESC, rs.id) AS rn
      FROM risk_signals rs
      WHERE rs.campaign_id = ${campaignId}::uuid AND rs.user_id = ANY(${userIds}::uuid[])
    ) x WHERE rn <= ${perUser}
    ORDER BY user_id, created_at DESC`;
  for (const r of rows) {
    const list = out.get(r.user_id) ?? [];
    list.push({ id: r.id, kind: r.kind, label: signalLabel(r.kind), weight: r.weight, details: r.details, createdAt: r.created_at });
    out.set(r.user_id, list);
  }
  return out;
}

// ============================ TỔNG QUAN ============================

export interface Overview {
  participants: number;
  verified: number;
  /** Tài khoản Game được tạo (email/mật khẩu hoặc Google) */
  accountsCreated: number;
  /** Phễu theo màn: số lượt đã bắt đầu màn N / số lượt hoàn thành màn N */
  levelFunnel: { level: number; started: number; completed: number; completionRate: number; medianSolveSec: number | null }[];
  /** Phễu theo từng minigame (màn × thử thách) */
  challengeFunnel: { level: number; stage: number; started: number; completed: number; completionRate: number; medianSolveSec: number | null }[];
  challengesCompleted: number;
  participantsInReview: number;
  runGrants: { defaultGranted: number; referralGranted: number; used: number; usedReferral: number; completed: number; finalClaimed: number };
  referrals: Record<string, number>;
  rewardsByType: { code: string; name: string; tier: string; source: string; granted: number; redeemed: number; redeeming: number; available: number; expired: number }[];
  inventory: { code: string; name: string; initial: number; remaining: number }[];
  redemptionsPending: number;
  fraudOpen: number;
  campaign: { state: string; configVersion: string; approved: boolean; pausedReason: string | null };
}

export async function getOverview(actor: AdminActor | null): Promise<Overview> {
  assertRole(actor, CAN_READ);
  const c = await getCampaign();
  const now = new Date();
  const [participants, verified, newPortal, inReview, funnel, challengeFunnel, grants, runsAgg, refGroups, rewards, inventory, pending, fraudOpen] = await Promise.all([
    prisma.campaignUser.count({ where: { campaignId: c.id } }),
    prisma.campaignUser.count({ where: { campaignId: c.id, user: { emailVerifiedAt: { not: null } } } }),
    prisma.analyticsEvent.count({ where: { name: 'account_created' } }),
    prisma.campaignUser.count({ where: { campaignId: c.id, status: 'REVIEW' } }),
    prisma.$queryRaw<{ level: number; started: bigint; completed: bigint; median_ms: number | null }[]>`
      WITH per AS (
        SELECT cp.run_id, cp.level, COUNT(*) FILTER (WHERE cp.status = 'COMPLETED') AS done
        FROM challenge_progress cp JOIN game_runs gr ON gr.id = cp.run_id
        WHERE gr.campaign_id = ${c.id}::uuid AND cp.stage <= ${POINTS.challengesPerLevel}
        GROUP BY cp.run_id, cp.level
      ), med AS (
        SELECT cp.level, percentile_cont(0.5) WITHIN GROUP (ORDER BY cp.solve_ms) AS median_ms
        FROM challenge_progress cp JOIN game_runs gr ON gr.id = cp.run_id
        WHERE gr.campaign_id = ${c.id}::uuid AND cp.status = 'COMPLETED' AND cp.solve_ms IS NOT NULL
        GROUP BY cp.level
      )
      SELECT per.level, COUNT(*) AS started,
             COUNT(*) FILTER (WHERE per.done >= ${POINTS.challengesPerLevel}) AS completed,
             MAX(med.median_ms) AS median_ms
      FROM per LEFT JOIN med ON med.level = per.level
      GROUP BY per.level ORDER BY per.level`,
    challengeStats(c.id, {}),
    prisma.runGrant.groupBy({ by: ['source'], where: { campaignId: c.id }, _count: true }),
    prisma.$queryRaw<{ used: bigint; used_referral: bigint; completed: bigint; claimed: bigint }[]>`
      SELECT COUNT(*) AS used,
             COUNT(*) FILTER (WHERE rg.source = 'REFERRAL') AS used_referral,
             COUNT(*) FILTER (WHERE gr.status IN ('ALL_LEVELS_COMPLETED','FINAL_ELIGIBLE','FINAL_CLAIMED')) AS completed,
             COUNT(*) FILTER (WHERE gr.status = 'FINAL_CLAIMED') AS claimed
      FROM game_runs gr JOIN run_grants rg ON rg.id = gr.grant_id
      WHERE gr.campaign_id = ${c.id}::uuid`,
    prisma.referral.groupBy({ by: ['status'], where: { campaignId: c.id }, _count: true }),
    prisma.$queryRaw<{ code: string; name: string; tier: string; source: string; granted: bigint; redeemed: bigint; redeeming: bigint; available: bigint; expired: bigint }[]>`
      SELECT d.code, d.name, d.tier, d.source_type::text AS source,
             COUNT(g.id) AS granted,
             COUNT(g.id) FILTER (WHERE g.status = 'REDEEMED') AS redeemed,
             COUNT(g.id) FILTER (WHERE g.status = 'REDEEMING') AS redeeming,
             COUNT(g.id) FILTER (WHERE g.status = 'AVAILABLE' AND g.expires_at > ${now}) AS available,
             COUNT(g.id) FILTER (WHERE g.status = 'EXPIRED' OR (g.status = 'AVAILABLE' AND g.expires_at <= ${now})) AS expired
      FROM reward_definitions d LEFT JOIN reward_grants g ON g.reward_definition_id = d.id
      WHERE d.campaign_id = ${c.id}::uuid AND d.config_version = ${CONFIG_VERSION}
      GROUP BY d.code, d.name, d.tier, d.source_type, d.sort_order ORDER BY d.sort_order`,
    prisma.rewardInventory.findMany({ where: { definition: { campaignId: c.id, configVersion: CONFIG_VERSION } }, include: { definition: true }, orderBy: { definition: { sortOrder: 'asc' } } }),
    prisma.redemption.count({ where: { campaignId: c.id, state: { in: ['PENDING', 'VERIFIED', 'PROCESSING'] } } }),
    prisma.fraudReview.count({ where: { campaignId: c.id, state: 'OPEN' } }),
  ]);
  const r = runsAgg[0];
  return {
    participants,
    verified,
    accountsCreated: newPortal,
    levelFunnel: funnel.map((f) => ({
      level: f.level,
      started: Number(f.started),
      completed: Number(f.completed),
      completionRate: Number(f.started) ? Number(f.completed) / Number(f.started) : 0,
      medianSolveSec: msToSec(f.median_ms),
    })),
    challengeFunnel: challengeFunnel.map((s) => ({
      level: s.level,
      stage: s.stage,
      started: s.started,
      completed: s.completed,
      completionRate: s.started ? s.completed / s.started : 0,
      medianSolveSec: msToSec(s.medianSolveMs),
    })),
    challengesCompleted: challengeFunnel.reduce((sum, s) => sum + s.completed, 0),
    participantsInReview: inReview,
    runGrants: {
      defaultGranted: grants.find((g) => g.source === 'DEFAULT')?._count ?? 0,
      referralGranted: grants.find((g) => g.source === 'REFERRAL')?._count ?? 0,
      used: Number(r?.used ?? 0),
      usedReferral: Number(r?.used_referral ?? 0),
      completed: Number(r?.completed ?? 0),
      finalClaimed: Number(r?.claimed ?? 0),
    },
    referrals: Object.fromEntries(refGroups.map((g) => [g.status, g._count])),
    rewardsByType: rewards.map((x) => ({
      code: x.code,
      name: x.name,
      tier: x.tier,
      source: x.source,
      granted: Number(x.granted),
      redeemed: Number(x.redeemed),
      redeeming: Number(x.redeeming),
      available: Number(x.available),
      expired: Number(x.expired),
    })),
    inventory: inventory.map((i) => ({ code: i.definition.code, name: i.definition.name, initial: i.initialQuantity, remaining: i.remainingQuantity })),
    redemptionsPending: pending,
    fraudOpen,
    campaign: { state: c.state, configVersion: c.configVersion, approved: !!c.configApprovedAt, pausedReason: c.pausedReason },
  };
}

// ============================ NGƯỜI CHƠI ============================

export interface PlayerRow {
  userId: string;
  /** Email tài khoản Game (Analyst: đã che) */
  account: string;
  displayName: string | null;
  verified: boolean;
  status: string;
  joinedAt: Date;
  riskScore: number;
  challengesCompleted: number;
  runs: number;
  rewards: number;
  referralsQualified: number;
}

export async function listPlayers(actor: AdminActor | null, opts: { q?: string; status?: string; page?: number; size?: number }) {
  assertRole(actor, CAN_READ);
  const c = await getCampaign();
  const { take, skip, page } = pageArgs(opts.page, opts.size);
  const q = (opts.q ?? '').trim().slice(0, 80);
  const like = `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
  const status = opts.status && ['ACTIVE', 'REVIEW', 'BLOCKED'].includes(opts.status) ? opts.status : null;
  const rows = await prisma.$queryRaw<
    { user_id: string; account: string; display_name: string | null; verified: boolean; status: string; joined_at: Date; risk_score: number; challenges: bigint; runs: bigint; rewards: bigint; refs: bigint; total: bigint }[]
  >`
    SELECT u.id AS user_id, COALESCE(u.email, u.portal_user_id, u.id::text) AS account, u.display_name, (u.email_verified_at IS NOT NULL) AS verified,
           cu.status::text AS status, cu.joined_at, cu.risk_score,
           (SELECT COUNT(*) FROM challenge_progress cp JOIN game_runs g2 ON g2.id = cp.run_id
             WHERE g2.campaign_id = cu.campaign_id AND g2.user_id = u.id AND cp.status = 'COMPLETED' AND cp.stage <= ${POINTS.challengesPerLevel}) AS challenges,
           (SELECT COUNT(*) FROM game_runs gr WHERE gr.campaign_id = cu.campaign_id AND gr.user_id = u.id) AS runs,
           (SELECT COUNT(*) FROM reward_grants g WHERE g.campaign_id = cu.campaign_id AND g.user_id = u.id) AS rewards,
           (SELECT COUNT(*) FROM referrals rf WHERE rf.campaign_id = cu.campaign_id AND rf.inviter_id = u.id AND rf.status = 'QUALIFIED') AS refs,
           COUNT(*) OVER () AS total
    FROM campaign_users cu JOIN users u ON u.id = cu.user_id
    WHERE cu.campaign_id = ${c.id}::uuid
      AND (${q} = '' OR u.email ILIKE ${like} OR u.portal_user_id ILIKE ${like} OR u.display_name ILIKE ${like})
      AND (${status}::text IS NULL OR cu.status::text = ${status}::text)
    ORDER BY cu.joined_at DESC
    LIMIT ${take} OFFSET ${skip}`;
  return {
    page,
    pageSize: take,
    total: Number(rows[0]?.total ?? 0),
    rows: rows.map(
      (r): PlayerRow => ({
        userId: r.user_id,
        account: maskAccount(r.account, actor),
        displayName: actor.role === 'ANALYST' ? null : r.display_name,
        verified: r.verified,
        status: r.status,
        joinedAt: r.joined_at,
        riskScore: r.risk_score,
        challengesCompleted: Number(r.challenges),
        runs: Number(r.runs),
        rewards: Number(r.rewards),
        referralsQualified: Number(r.refs),
      }),
    ),
  };
}

export async function getPlayer(actor: AdminActor | null, userId: string) {
  assertRole(actor, CAN_READ);
  const c = await getCampaign();
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const participant = await prisma.campaignUser.findUnique({ where: { campaignId_userId: { campaignId: c.id, userId } } });
  if (!user || !participant) throw new AppError('NOT_FOUND', 'Không tìm thấy người chơi.');
  const [runs, done, rewards, refsOut, refIn, fraud, signals] = await Promise.all([
    prisma.gameRun.findMany({ where: { campaignId: c.id, userId }, orderBy: { runNumber: 'asc' }, include: { grant: true } }),
    prisma.challengeProgress.findMany({
      where: { status: 'COMPLETED', stage: { lte: POINTS.challengesPerLevel }, run: { campaignId: c.id, userId } },
      select: { runId: true, level: true, stage: true },
    }),
    prisma.rewardGrant.findMany({ where: { campaignId: c.id, userId }, include: { definition: true, redemption: true }, orderBy: { grantedAt: 'desc' } }),
    prisma.referral.groupBy({ by: ['status'], where: { campaignId: c.id, inviterId: userId }, _count: true }),
    prisma.referral.findUnique({ where: { campaignId_inviteeId: { campaignId: c.id, inviteeId: userId } } }),
    prisma.fraudReview.findMany({ where: { campaignId: c.id, userId }, orderBy: { createdAt: 'desc' } }),
    prisma.riskSignal.findMany({ where: { campaignId: c.id, userId }, orderBy: { createdAt: 'desc' }, take: 200 }),
  ]);
  const doneByRun = new Map<string, { level: number; stage: number }[]>();
  for (const d of done) doneByRun.set(d.runId, [...(doneByRun.get(d.runId) ?? []), d]);
  return {
    user: {
      id: user.id,
      account: maskAccount(user.email ?? user.portalUserId ?? user.id, actor),
      hasPassword: !!user.passwordHash,
      googleLinked: (await prisma.oAuthAccount.count({ where: { userId: user.id, provider: 'google' } })) > 0,
      accountStatus: user.accountStatus,
      displayName: actor.role === 'ANALYST' ? null : user.displayName,
      verified: !!user.verifiedAt,
      emailVerified: !!user.emailVerifiedAt,
      firstSeenAt: user.firstSeenAt,
      lastLoginAt: user.lastLoginAt,
    },
    participant: {
      status: participant.status,
      referralCode: participant.referralCode,
      joinedAt: participant.joinedAt,
      onboardedAt: participant.onboardedAt,
      riskScore: participant.riskScore,
    },
    runs: runs.map((r) => {
      const d = doneByRun.get(r.id) ?? [];
      return {
        id: r.id,
        runNumber: r.runNumber,
        status: r.status,
        source: `${r.grant.source}${r.grant.batch ? ` #${r.grant.batch}` : ''}`,
        challengesCompleted: d.length,
        levelsCompleted: levelsCompletedFrom(d),
        score: runScore(d.length),
        startedAt: r.startedAt,
        finalClaimedAt: r.finalClaimedAt,
      };
    }),
    rewards: rewards.map((g) => ({
      id: g.id,
      code: g.definition.code,
      name: g.definition.name,
      tier: g.definition.tier,
      source: g.sourceType,
      status: g.status,
      grantedAt: g.grantedAt,
      expiresAt: g.expiresAt,
      redemption: g.redemption?.state ?? null,
    })),
    referralsAsInviter: Object.fromEntries(refsOut.map((g) => [g.status, g._count])),
    invitedBy: refIn ? { status: refIn.status, inviterId: refIn.inviterId } : null,
    fraud: fraud.map((f) => ({ id: f.id, reasonCode: f.reasonCode, state: f.state, createdAt: f.createdAt })),
    signals: signals.map((s): RiskSignalView => ({ id: s.id, kind: s.kind, label: signalLabel(s.kind), weight: s.weight, details: s.details, createdAt: s.createdAt })),
  };
}

/** Khóa/mở tham gia (BLOCKED/ACTIVE) — bắt buộc lý do, có audit. Không xóa dữ liệu, không thu hồi quà. */
export async function setParticipantStatus(actor: AdminActor | null, userId: string, status: 'ACTIVE' | 'BLOCKED' | 'REVIEW', reason: string) {
  assertRole(actor, CAN_OPERATE);
  const why = reasonRequired(reason);
  const c = await getCampaign();
  await withTx(async (tx) => {
    const p = await lockParticipant(tx, c.id, userId);
    if (!p) throw new AppError('NOT_FOUND', 'Không tìm thấy người chơi.');
    if (p.status === status) return;
    await tx.campaignUser.update({ where: { campaignId_userId: { campaignId: c.id, userId } }, data: { status } });
    await audit(tx, { actorType: 'ADMIN', actorId: actor.id, action: 'PARTICIPANT_STATUS', entityType: 'user', entityId: userId, before: { status: p.status }, after: { status }, reason: why });
  });
}

// ============================ LƯỢT CHƠI ============================

export async function listRuns(actor: AdminActor | null, opts: { status?: string; page?: number; size?: number }) {
  assertRole(actor, CAN_READ);
  const c = await getCampaign();
  const { take, skip, page } = pageArgs(opts.page, opts.size);
  const status = opts.status && ['ACTIVE', 'ALL_LEVELS_COMPLETED', 'FINAL_ELIGIBLE', 'FINAL_CLAIMED', 'EXPIRED'].includes(opts.status) ? opts.status : null;
  const rows = await prisma.$queryRaw<
    { id: string; user_id: string; account: string; run_number: number; status: string; source: string; batch: number; started_at: Date; final_claimed_at: Date | null; completed: bigint; levels: bigint; total: bigint }[]
  >`
    SELECT gr.id, gr.user_id, COALESCE(u.email, u.portal_user_id, u.id::text) AS account, gr.run_number, gr.status::text AS status, rg.source::text AS source, rg.batch,
           gr.started_at, gr.final_claimed_at,
           (SELECT COUNT(*) FROM challenge_progress cp WHERE cp.run_id = gr.id AND cp.status = 'COMPLETED' AND cp.stage <= ${POINTS.challengesPerLevel}) AS completed,
           (SELECT COUNT(*) FROM (SELECT cp.level FROM challenge_progress cp WHERE cp.run_id = gr.id AND cp.status = 'COMPLETED' AND cp.stage <= ${POINTS.challengesPerLevel}
              GROUP BY cp.level HAVING COUNT(*) >= ${POINTS.challengesPerLevel}) lv) AS levels,
           COUNT(*) OVER () AS total
    FROM game_runs gr JOIN users u ON u.id = gr.user_id JOIN run_grants rg ON rg.id = gr.grant_id
    WHERE gr.campaign_id = ${c.id}::uuid AND (${status}::text IS NULL OR gr.status::text = ${status}::text)
    ORDER BY gr.started_at DESC LIMIT ${take} OFFSET ${skip}`;
  return {
    page,
    pageSize: take,
    total: Number(rows[0]?.total ?? 0),
    rows: rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      account: maskAccount(r.account, actor),
      runNumber: r.run_number,
      status: r.status,
      source: r.source,
      batch: r.batch,
      startedAt: r.started_at,
      finalClaimedAt: r.final_claimed_at,
      challengesCompleted: Number(r.completed),
      levelsCompleted: Number(r.levels),
      score: runScore(Number(r.completed)),
    })),
  };
}

// ============================ REFERRAL ============================

export async function listReferrals(actor: AdminActor | null, opts: { status?: string; page?: number; size?: number }) {
  assertRole(actor, CAN_READ);
  const c = await getCampaign();
  const { take, skip, page } = pageArgs(opts.page, opts.size);
  const where = {
    campaignId: c.id,
    ...(opts.status && ['PENDING', 'VERIFIED', 'QUALIFIED', 'REJECTED', 'REVIEW'].includes(opts.status) ? { status: opts.status as 'REVIEW' } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.referral.count({ where }),
    prisma.referral.findMany({ where, orderBy: { createdAt: 'desc' }, take, skip }),
  ]);
  const ids = [...new Set(rows.flatMap((r) => [r.inviterId, r.inviteeId]))];
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, email: true, portalUserId: true } });
  const pid = new Map(users.map((u) => [u.id, maskAccount(u.email ?? u.portalUserId ?? u.id, actor)]));
  return {
    page,
    pageSize: take,
    total,
    rows: rows.map((r) => ({
      id: r.id,
      inviterId: r.inviterId,
      inviter: pid.get(r.inviterId) ?? '',
      inviteeId: r.inviteeId,
      invitee: pid.get(r.inviteeId) ?? '',
      status: r.status,
      reviewReason: r.reviewReason,
      createdAt: r.createdAt,
      qualifiedAt: r.qualifiedAt,
    })),
  };
}

/**
 * Duyệt referral đang REVIEW. Approve → QUALIFIED + cấp lượt theo floor(qualified/10) (idempotent).
 * Reject → REJECTED (không âm thầm thu hồi lượt đã cấp trước đó — §5.2).
 */
export async function reviewReferral(actor: AdminActor | null, referralId: string, decision: 'APPROVE' | 'REJECT', reason: string) {
  assertRole(actor, CAN_OPERATE);
  const why = reasonRequired(reason);
  const c = await getCampaign();
  const ref = await prisma.referral.findFirst({ where: { id: referralId, campaignId: c.id } });
  if (!ref) throw new AppError('NOT_FOUND', 'Không tìm thấy referral.');
  return withTx(async (tx) => {
    await lockParticipant(tx, c.id, ref.inviterId);
    const rows = await tx.$queryRaw<{ status: string }[]>`SELECT status::text AS status FROM referrals WHERE id = ${ref.id}::uuid FOR UPDATE`;
    const current = rows[0]?.status;
    if (decision === 'APPROVE') {
      if (current !== 'REVIEW') throw new AppError('CONFLICT', `Chỉ duyệt được referral đang REVIEW (hiện tại: ${current}).`);
      await tx.referral.update({ where: { id: ref.id }, data: { status: 'QUALIFIED', qualifiedAt: new Date() } });
      const newGrants = await grantExtraRuns(tx, c.id, ref.inviterId);
      await audit(tx, { actorType: 'ADMIN', actorId: actor.id, action: 'REFERRAL_APPROVED', entityType: 'referral', entityId: ref.id, before: { status: current }, after: { status: 'QUALIFIED', newGrants }, reason: why });
      return { status: 'QUALIFIED', newGrants };
    }
    if (current === 'QUALIFIED' || current === 'REJECTED') throw new AppError('CONFLICT', `Referral đã ở trạng thái ${current}.`);
    await tx.referral.update({ where: { id: ref.id }, data: { status: 'REJECTED', reviewReason: why } });
    await audit(tx, { actorType: 'ADMIN', actorId: actor.id, action: 'REFERRAL_REJECTED', entityType: 'referral', entityId: ref.id, before: { status: current }, after: { status: 'REJECTED' }, reason: why });
    return { status: 'REJECTED', newGrants: 0 };
  });
}

// ============================ QUÀ & ĐỔI QUÀ ============================

export async function listRewardGrants(actor: AdminActor | null, opts: { source?: string; status?: string; page?: number; size?: number }) {
  assertRole(actor, CAN_READ);
  const c = await getCampaign();
  const { take, skip, page } = pageArgs(opts.page, opts.size);
  const where = {
    campaignId: c.id,
    ...(opts.source && ['MILESTONE', 'FINAL'].includes(opts.source) ? { sourceType: opts.source as 'FINAL' } : {}),
    ...(opts.status && ['AVAILABLE', 'REDEEMING', 'REDEEMED', 'EXPIRED', 'REVIEW', 'CANCELLED'].includes(opts.status) ? { status: opts.status as 'AVAILABLE' } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.rewardGrant.count({ where }),
    prisma.rewardGrant.findMany({ where, include: { definition: true }, orderBy: { grantedAt: 'desc' }, take, skip }),
  ]);
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.userId))] } }, select: { id: true, email: true, portalUserId: true } });
  const pid = new Map(users.map((u) => [u.id, maskAccount(u.email ?? u.portalUserId ?? u.id, actor)]));
  return {
    page,
    pageSize: take,
    total,
    rows: rows.map((g) => ({
      id: g.id,
      userId: g.userId,
      account: pid.get(g.userId) ?? '',
      code: g.definition.code,
      name: g.definition.name,
      tier: g.definition.tier,
      source: g.sourceType,
      status: g.status,
      grantedAt: g.grantedAt,
      expiresAt: g.expiresAt,
    })),
  };
}

export async function listRedemptions(actor: AdminActor | null, opts: { state?: string; page?: number; size?: number }) {
  assertRole(actor, CAN_READ);
  const c = await getCampaign();
  const { take, skip, page } = pageArgs(opts.page, opts.size);
  const state = opts.state && ['PENDING', 'VERIFIED', 'PROCESSING', 'REDEEMED', 'REJECTED'].includes(opts.state) ? opts.state : undefined;
  const where = { campaignId: c.id, ...(state ? { state: state as 'PENDING' } : {}) };
  const [total, rows] = await Promise.all([
    prisma.redemption.count({ where }),
    prisma.redemption.findMany({ where, include: { grant: { include: { definition: true } } }, orderBy: { createdAt: 'asc' }, take, skip }),
  ]);
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.userId))] } }, select: { id: true, email: true, portalUserId: true } });
  const pid = new Map(users.map((u) => [u.id, maskAccount(u.email ?? u.portalUserId ?? u.id, actor)]));
  return {
    page,
    pageSize: take,
    total,
    rows: rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      account: pid.get(r.userId) ?? '',
      reward: r.grant.definition.name,
      code: r.grant.definition.code,
      tier: r.grant.definition.tier,
      expiresAt: r.grant.expiresAt,
      state: r.state,
      kind: r.grant.definition.kind,
      /** Quà cấp vào tài khoản Portal → cần nhân sự đối soát email Portal trước khi cấp */
      needsPortal: requiresPortal(r.grant.definition.kind),
      portalEmail: r.portalEmail ? maskAccount(r.portalEmail, actor) : null,
      verifiedAt: r.verifiedAt,
      orderRef: r.orderRef,
      userNote: actor.role === 'ANALYST' ? null : r.userNote,
      operatorNote: r.operatorNote,
      externalRef: r.externalRef,
      attempts: r.attempts,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    })),
  };
}

const REDEMPTION_TRANSITIONS: Record<string, string[]> = {
  PENDING: ['PROCESSING', 'REDEEMED', 'REJECTED'],
  VERIFIED: ['PROCESSING', 'REDEEMED', 'REJECTED'],
  PROCESSING: ['REDEEMED', 'REJECTED'],
  REDEEMED: [],
  REJECTED: [],
};
/** Quà cấp vào Portal: BẮT BUỘC đối soát tài khoản Portal (VERIFIED) trước khi xử lý/cấp */
const PORTAL_REDEMPTION_TRANSITIONS: Record<string, string[]> = {
  PENDING: ['VERIFIED', 'REJECTED'],
  VERIFIED: ['PROCESSING', 'REDEEMED', 'REJECTED'],
  PROCESSING: ['REDEEMED', 'REJECTED'],
  REDEEMED: [],
  REJECTED: [],
};

/**
 * Operator xử lý yêu cầu đổi quà thủ công (chưa có billing API). Chuyển trạng thái hợp lệ, bắt buộc lý do,
 * REDEEMED cần mã tham chiếu (đơn hàng/ticket Portal). REJECTED → quà trở lại AVAILABLE để người chơi gửi lại.
 */
export async function resolveRedemption(
  actor: AdminActor | null,
  redemptionId: string,
  input: { state: 'VERIFIED' | 'PROCESSING' | 'REDEEMED' | 'REJECTED'; reason: string; externalRef?: string; voucherCode?: string },
) {
  assertRole(actor, CAN_OPERATE);
  const why = reasonRequired(input.reason);
  const c = await getCampaign();
  const externalRef = input.externalRef?.trim().slice(0, 100) || null;
  const voucherCode = input.voucherCode?.trim().slice(0, 64) || null;
  if (input.state === 'REDEEMED' && !externalRef) throw new AppError('VALIDATION_FAILED', 'Cần nhập mã đơn hàng/ticket Portal đã xử lý.');
  return withTx(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string; state: string; reward_grant_id: string; campaign_id: string; kind: string }[]>`
      SELECT r.id, r.state::text AS state, r.reward_grant_id, r.campaign_id, d.kind
      FROM redemptions r JOIN reward_grants g ON g.id = r.reward_grant_id JOIN reward_definitions d ON d.id = g.reward_definition_id
      WHERE r.id = ${redemptionId}::uuid FOR UPDATE OF r`;
    const r = rows[0];
    if (!r || r.campaign_id !== c.id) throw new AppError('NOT_FOUND', 'Không tìm thấy yêu cầu đổi quà.');
    const table = requiresPortal(r.kind) ? PORTAL_REDEMPTION_TRANSITIONS : REDEMPTION_TRANSITIONS;
    if (!table[r.state]?.includes(input.state)) {
      if (requiresPortal(r.kind) && r.state === 'PENDING') throw new AppError('CONFLICT', 'Quà cấp vào Portal: cần xác minh tài khoản Portal (Đã xác minh) trước khi xử lý.');
      throw new AppError('CONFLICT', `Không thể chuyển từ ${r.state} sang ${input.state}.`);
    }
    if (externalRef && input.state === 'REDEEMED') {
      const dup = await tx.redemption.findFirst({ where: { campaignId: c.id, externalRef, NOT: { id: r.id } }, select: { id: true } });
      if (dup) throw new AppError('CONFLICT', 'Mã tham chiếu này đã được dùng cho yêu cầu khác.');
    }
    await tx.redemption.update({
      where: { id: r.id },
      data: {
        state: input.state,
        operatorNote: why,
        resolvedBy: actor.id,
        ...(input.state === 'REDEEMED' ? { externalRef } : {}),
        ...(input.state === 'VERIFIED' ? { verifiedAt: new Date(), verifiedBy: actor.id } : {}),
      },
    });
    const grantStatus = input.state === 'REDEEMED' ? 'REDEEMED' : input.state === 'REJECTED' ? 'AVAILABLE' : 'REDEEMING';
    await tx.rewardGrant.update({
      where: { id: r.reward_grant_id },
      data: { status: grantStatus, ...(input.state === 'REDEEMED' && voucherCode ? { voucherCode } : {}) },
    });
    await audit(tx, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: `REDEMPTION_${input.state}`,
      entityType: 'redemption',
      entityId: r.id,
      before: { state: r.state },
      after: { state: input.state, externalRef, voucherIssued: !!voucherCode },
      reason: why,
    });
    if (input.state === 'REDEEMED') {
      await tx.analyticsEvent.createMany({ data: [{ eventId: `reward_redeemed:${r.reward_grant_id}`, name: 'reward_redeemed', userId: null }], skipDuplicates: true });
    }
    return { state: input.state };
  });
}

// ============================ GIAN LẬN ============================

export async function listFraud(actor: AdminActor | null, opts: { state?: string; page?: number; size?: number }) {
  assertRole(actor, CAN_READ);
  const c = await getCampaign();
  const { take, skip, page } = pageArgs(opts.page, opts.size);
  const where = { campaignId: c.id, ...(opts.state && ['OPEN', 'CLEARED', 'CONFIRMED'].includes(opts.state) ? { state: opts.state as 'OPEN' } : {}) };
  const [total, rows] = await Promise.all([prisma.fraudReview.count({ where }), prisma.fraudReview.findMany({ where, orderBy: { createdAt: 'desc' }, take, skip })]);
  const userIds = [...new Set(rows.map((r) => r.userId))];
  const [users, parts, signals] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true, portalUserId: true } }),
    prisma.campaignUser.findMany({ where: { campaignId: c.id, userId: { in: userIds } }, select: { userId: true, status: true, riskScore: true } }),
    recentSignals(c.id, userIds, 10),
  ]);
  const pid = new Map(users.map((u) => [u.id, maskAccount(u.email ?? u.portalUserId ?? u.id, actor)]));
  const part = new Map(parts.map((p) => [p.userId, p]));
  return {
    page,
    pageSize: take,
    total,
    rows: rows.map((f) => ({
      id: f.id,
      userId: f.userId,
      account: pid.get(f.userId) ?? '',
      reasonCode: f.reasonCode,
      details: f.details,
      state: f.state,
      resolutionNote: f.resolutionNote,
      createdAt: f.createdAt,
      resolvedAt: f.resolvedAt,
      participantStatus: part.get(f.userId)?.status ?? null,
      riskScore: part.get(f.userId)?.riskScore ?? 0,
      signals: signals.get(f.userId) ?? [],
    })),
  };
}

function detailsReferralId(details: unknown): string | null {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return null;
  const v = (details as Record<string, unknown>).referralId;
  return typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : null;
}

/** Referral REVIEW liên quan tới hồ sơ: REFERRAL_* → đúng referral trong details; RISK_MULTI_SIGNAL → mọi referral REVIEW của tài khoản */
async function relatedReviewReferrals(db: Tx | typeof prisma, campaignId: string, f: { userId: string; reasonCode: string; details: unknown }) {
  const where = { campaignId, status: 'REVIEW' as const, OR: [{ inviterId: f.userId }, { inviteeId: f.userId }] };
  if (f.reasonCode.startsWith('REFERRAL_')) {
    const refId = detailsReferralId(f.details);
    if (!refId) return [];
    return db.referral.findMany({ where: { ...where, id: refId }, select: { id: true, inviterId: true, inviteeId: true } });
  }
  if (f.reasonCode === 'RISK_MULTI_SIGNAL') {
    return db.referral.findMany({ where, select: { id: true, inviterId: true, inviteeId: true }, orderBy: { id: 'asc' } });
  }
  return [];
}

export interface FraudResolution {
  state: 'CLEARED' | 'CONFIRMED';
  participantStatus: string | null;
  releasedGrants: number;
  cancelledGrants: number;
  qualifiedReferrals: number;
  rejectedReferrals: number;
  /** Referral vẫn giữ REVIEW vì bên còn lại đang bị rà soát/khóa hoặc có hồ sơ riêng đang mở */
  heldReferrals: number;
  newRunGrants: number;
}

/**
 * Kết luận hồ sơ rủi ro — MỘT transaction, có audit. Không đổi xác suất/tồn kho quà.
 *
 * CLEARED (không vi phạm):
 * - participant REVIEW → ACTIVE và quà đang tạm giữ (REVIEW) → AVAILABLE, CHỈ khi tài khoản không còn hồ sơ OPEN khác;
 * - referral REVIEW liên quan → QUALIFIED (khi cả người mời và người được mời đều ACTIVE, và referral không có hồ sơ riêng
 *   đang mở), rồi cấp lượt bổ sung theo floor(qualified/10) cho người mời (idempotent).
 * CONFIRMED (vi phạm): giữ nguyên trạng thái tham gia (khóa tài khoản là thao tác riêng ở trang người chơi);
 * referral REVIEW liên quan → REJECTED; quà đang tạm giữ của tài khoản → CANCELLED.
 *
 * Thứ tự khóa: campaign_users (theo id tăng dần) → fraud_reviews → referrals → reward_grants.
 */
export async function resolveFraud(actor: AdminActor | null, id: string, state: 'CLEARED' | 'CONFIRMED', note: string): Promise<FraudResolution> {
  assertRole(actor, CAN_OPERATE);
  const why = reasonRequired(note);
  const c = await getCampaign();
  const f = await prisma.fraudReview.findFirst({ where: { id, campaignId: c.id } });
  if (!f) throw new AppError('NOT_FOUND', 'Không tìm thấy hồ sơ.');
  if (f.state !== 'OPEN') throw new AppError('CONFLICT', 'Hồ sơ đã được xử lý.');
  // Ứng viên (đọc trước để biết cần khóa participant nào); kiểm tra lại sau khi đã khóa.
  const candidates = await relatedReviewReferrals(prisma, c.id, f);
  const involved = [...new Set([f.userId, ...candidates.flatMap((r) => [r.inviterId, r.inviteeId])])];

  return withTx(async (tx) => {
    // 1) Khóa campaign_users theo id tăng dần (thứ tự khóa #1)
    const parts = await tx.campaignUser.findMany({ where: { campaignId: c.id, userId: { in: involved } }, select: { id: true, userId: true }, orderBy: { id: 'asc' } });
    const statusOf = new Map<string, string>();
    for (const p of parts) {
      const locked = await lockParticipant(tx, c.id, p.userId);
      if (locked) statusOf.set(p.userId, locked.status);
    }
    const before = statusOf.get(f.userId) ?? null;

    // 2) Khóa hồ sơ & kiểm tra lại trạng thái (chống xử lý đồng thời)
    const fr = await tx.$queryRaw<{ state: string }[]>`SELECT state::text AS state FROM fraud_reviews WHERE id = ${f.id}::uuid FOR UPDATE`;
    if (fr[0]?.state !== 'OPEN') throw new AppError('CONFLICT', 'Hồ sơ đã được xử lý.');
    const now = new Date();
    await tx.fraudReview.update({ where: { id: f.id }, data: { state, reviewerId: actor.id, resolutionNote: why, resolvedAt: now } });

    // 3) Khóa referral ứng viên và chỉ giữ những referral vẫn đang REVIEW
    const candIds = candidates.map((r) => r.id);
    const lockedRefs = candIds.length
      ? await tx.$queryRaw<{ id: string; inviter_id: string; invitee_id: string; status: string }[]>`
          SELECT id, inviter_id, invitee_id, status::text AS status FROM referrals
          WHERE id = ANY(${candIds}::uuid[]) ORDER BY id FOR UPDATE`
      : [];
    const refs = lockedRefs.filter((r) => r.status === 'REVIEW');

    const result: FraudResolution = { state, participantStatus: before, releasedGrants: 0, cancelledGrants: 0, qualifiedReferrals: 0, rejectedReferrals: 0, heldReferrals: 0, newRunGrants: 0 };

    if (state === 'CLEARED') {
      const otherOpen = await tx.fraudReview.count({ where: { campaignId: c.id, userId: f.userId, state: 'OPEN', NOT: { id: f.id } } });
      if (otherOpen === 0) {
        if (before === 'REVIEW') {
          await tx.campaignUser.update({ where: { campaignId_userId: { campaignId: c.id, userId: f.userId } }, data: { status: 'ACTIVE' } });
          statusOf.set(f.userId, 'ACTIVE');
          result.participantStatus = 'ACTIVE';
        }
        const released = await tx.rewardGrant.updateMany({ where: { campaignId: c.id, userId: f.userId, status: 'REVIEW' }, data: { status: 'AVAILABLE' } });
        result.releasedGrants = released.count;
      }
      // Referral có hồ sơ REFERRAL_* riêng đang mở → để hồ sơ đó quyết định
      const ownOpen = refs.length
        ? await tx.fraudReview.findMany({ where: { campaignId: c.id, state: 'OPEN', reasonCode: { startsWith: 'REFERRAL_' }, NOT: { id: f.id } }, select: { details: true } })
        : [];
      const ownOpenIds = new Set(ownOpen.map((o) => detailsReferralId(o.details)).filter((x): x is string => !!x));
      const inviters = new Set<string>();
      const qualified: string[] = [];
      for (const r of refs) {
        const ok = statusOf.get(r.inviter_id) === 'ACTIVE' && statusOf.get(r.invitee_id) === 'ACTIVE' && !ownOpenIds.has(r.id);
        if (!ok) {
          result.heldReferrals++;
          continue;
        }
        await tx.referral.update({ where: { id: r.id }, data: { status: 'QUALIFIED', qualifiedAt: now } });
        qualified.push(r.id);
        inviters.add(r.inviter_id);
      }
      result.qualifiedReferrals = qualified.length;
      for (const inviterId of [...inviters].sort()) result.newRunGrants += await grantExtraRuns(tx, c.id, inviterId);
      await audit(tx, {
        actorType: 'ADMIN',
        actorId: actor.id,
        action: 'FRAUD_CLEARED',
        entityType: 'fraud_review',
        entityId: f.id,
        before: { state: 'OPEN', participantStatus: before },
        after: { state, participantStatus: result.participantStatus, releasedGrants: result.releasedGrants, qualifiedReferrals: qualified, heldReferrals: result.heldReferrals, newRunGrants: result.newRunGrants },
        reason: why,
      });
      return result;
    }

    // CONFIRMED
    const refIds = refs.map((r) => r.id);
    if (refIds.length) {
      const rejected = await tx.referral.updateMany({ where: { id: { in: refIds }, status: 'REVIEW' }, data: { status: 'REJECTED', reviewReason: 'FRAUD_CONFIRMED' } });
      result.rejectedReferrals = rejected.count;
    }
    const cancelled = await tx.rewardGrant.updateMany({ where: { campaignId: c.id, userId: f.userId, status: 'REVIEW' }, data: { status: 'CANCELLED' } });
    result.cancelledGrants = cancelled.count;
    await audit(tx, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: 'FRAUD_CONFIRMED',
      entityType: 'fraud_review',
      entityId: f.id,
      before: { state: 'OPEN', participantStatus: before },
      after: { state, participantStatus: before, rejectedReferrals: refIds, cancelledGrants: result.cancelledGrants },
      reason: why,
    });
    return result;
  });
}

// ============================ CHIẾN DỊCH ============================

export type CampaignAction = 'approve' | 'activate' | 'pause' | 'resume' | 'end';

/**
 * Vòng đời chiến dịch (OWNER): DRAFT →approve→ APPROVED →activate→ ACTIVE ⇄ PAUSED → ENDED.
 * Không có thao tác sửa luật/xác suất/tồn kho. Pause không xóa kết quả, không đổi tỷ lệ.
 */
export async function campaignTransition(actor: AdminActor | null, action: CampaignAction, input: { reason: string; publicNotice?: string }) {
  assertRole(actor, ['OWNER']);
  const why = reasonRequired(input.reason);
  const c = await getCampaign();
  const from = c.state;
  let data: Record<string, unknown>;
  switch (action) {
    case 'approve': {
      if (from !== 'DRAFT') throw new AppError('CONFLICT', 'Chỉ phê duyệt cấu hình khi chiến dịch ở trạng thái DRAFT.');
      const errs = validateWeights(
        FINAL_REWARDS.map((f) => ({ code: f.code, weightBp: f.weightBp, limited: f.quantity !== null, isFree: f.isFree, inStock: true })),
        TOTAL_WEIGHT_BP,
      );
      const cap = FINAL_REWARDS.reduce((s, f) => s + (f.quantity ?? 0), 0);
      // v3: tổng suất giới hạn theo bảng quà mới (FINAL_LIMITED_TOTAL); kiểm tra thêm mọi quà giới hạn có số lượng > 0
      const badQty = FINAL_REWARDS.some((f) => f.quantity !== null && f.quantity <= 0);
      if (errs.length || cap !== FINAL_LIMITED_TOTAL || badQty) throw new AppError('CONFIG_LOCKED', `Cấu hình quà không hợp lệ: ${[...errs, badQty ? 'số lượng quà giới hạn phải > 0' : ''].filter(Boolean).join('; ')}`);
      const defs = await prisma.rewardDefinition.count({ where: { campaignId: c.id, configVersion: CONFIG_VERSION } });
      if (!defs) throw new AppError('CONFLICT', 'Chưa khởi tạo định nghĩa quà cho phiên bản cấu hình hiện tại (chạy pnpm campaign:init).');
      data = { state: 'APPROVED', configApprovedAt: new Date(), configApprovedBy: actor.username, configVersion: CONFIG_VERSION };
      break;
    }
    case 'activate':
      if (from !== 'APPROVED' || !c.configApprovedAt) throw new AppError('CONFLICT', 'Chỉ kích hoạt khi cấu hình đã được phê duyệt (APPROVED).');
      data = { state: 'ACTIVE' };
      break;
    case 'pause': {
      if (from !== 'ACTIVE') throw new AppError('CONFLICT', 'Chỉ tạm dừng khi chiến dịch đang ACTIVE.');
      const notice = (input.publicNotice ?? '').trim();
      if (notice.length < 5) throw new AppError('VALIDATION_FAILED', 'Cần nhập thông báo công khai cho người chơi.');
      data = { state: 'PAUSED', pausedAt: new Date(), pausedReason: why, publicNotice: notice.slice(0, 300) };
      break;
    }
    case 'resume':
      if (from !== 'PAUSED') throw new AppError('CONFLICT', 'Chiến dịch không ở trạng thái tạm dừng.');
      data = { state: 'ACTIVE', pausedAt: null, pausedReason: null, publicNotice: null };
      break;
    case 'end':
      if (from !== 'ACTIVE' && from !== 'PAUSED') throw new AppError('CONFLICT', 'Chỉ kết thúc chiến dịch đang chạy hoặc tạm dừng.');
      data = { state: 'ENDED' };
      break;
  }
  await prisma.$transaction(async (tx) => {
    const updated = await tx.campaign.updateMany({ where: { id: c.id, state: from }, data });
    if (updated.count !== 1) throw new AppError('CONFLICT', 'Trạng thái chiến dịch vừa thay đổi, vui lòng tải lại.');
    await audit(tx, { actorType: 'ADMIN', actorId: actor.id, action: `CAMPAIGN_${action.toUpperCase()}`, entityType: 'campaign', entityId: c.id, before: { state: from }, after: data, reason: why });
  });
  return { from, to: data.state as string };
}

/**
 * ADMIN-02: không có đường sửa xác suất/trọng số/số lượng quà qua UI. Mọi yêu cầu đều bị từ chối;
 * chiến dịch đã phê duyệt/đang chạy trả CONFIG_LOCKED. Thay đổi luật phải đi qua phiên bản cấu hình mới được InterData duyệt.
 */
export async function attemptConfigChange(actor: AdminActor | null, change: unknown): Promise<never> {
  assertRole(actor, ['OWNER']);
  const c = await getCampaign();
  await audit(prisma, { actorType: 'ADMIN', actorId: actor.id, action: 'CONFIG_CHANGE_BLOCKED', entityType: 'campaign', entityId: c.id, after: { state: c.state, attempted: JSON.stringify(change ?? null).slice(0, 500) } });
  if (c.state !== 'DRAFT') {
    throw new AppError('CONFIG_LOCKED', 'Cấu hình quà/xác suất đã khóa: chiến dịch đã phê duyệt hoặc đang chạy. Không thể chỉnh sửa trực tiếp trên production.');
  }
  throw new AppError('CONFIG_LOCKED', 'Cấu hình chỉ được thay đổi qua phiên bản cấu hình mới trong mã nguồn (CONFIG_VERSION) sau khi InterData phê duyệt.');
}

// ============================ AUDIT ============================

export async function listAudit(actor: AdminActor | null, opts: { action?: string; page?: number; size?: number }) {
  assertRole(actor, ['OWNER', 'OPERATOR']);
  const { take, skip, page } = pageArgs(opts.page, opts.size);
  const action = (opts.action ?? '').trim().toUpperCase().slice(0, 60);
  const where = action ? { action: { startsWith: action } } : {};
  const [total, rows] = await Promise.all([prisma.auditLog.count({ where }), prisma.auditLog.findMany({ where, orderBy: { id: 'desc' }, take, skip })]);
  const adminIds = [...new Set(rows.filter((r) => r.actorType === 'ADMIN' && r.actorId).map((r) => r.actorId!))];
  const admins = await prisma.adminUser.findMany({ where: { id: { in: adminIds } }, select: { id: true, username: true } });
  const an = new Map(admins.map((a) => [a.id, a.username]));
  return {
    page,
    pageSize: take,
    total,
    rows: rows.map((r) => ({
      id: r.id.toString(),
      actorType: r.actorType,
      actor: r.actorType === 'ADMIN' ? (an.get(r.actorId ?? '') ?? r.actorId) : r.actorId,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      reason: r.reason,
      before: r.beforeJson,
      after: r.afterJson,
      createdAt: r.createdAt,
    })),
  };
}

// ============================ EXPORT ============================

export type ExportType = 'players' | 'referrals' | 'rewards' | 'redemptions' | 'challenges';
const MAX_EXPORT_ROWS = 100_000;

function dateRange(from?: string, to?: string): { gte?: Date; lt?: Date } {
  const r: { gte?: Date; lt?: Date } = {};
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) r.gte = new Date(`${from}T00:00:00+07:00`);
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) r.lt = new Date(new Date(`${to}T00:00:00+07:00`).getTime() + 86_400_000);
  return r;
}

/** Dữ liệu export: không có token, seed, IP, ghi chú tự do của người chơi. Có audit EXPORT. */
export async function exportData(actor: AdminActor | null, type: ExportType, opts: { from?: string; to?: string; status?: string }): Promise<{ headers: string[]; rows: (string | number | boolean | Date | null)[][] }> {
  assertRole(actor, CAN_READ);
  const c = await getCampaign();
  const range = dateRange(opts.from, opts.to);
  const hasRange = range.gte || range.lt;
  let result: { headers: string[]; rows: (string | number | boolean | Date | null)[][] };
  const users = async (ids: string[]) => {
    const us = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, email: true, portalUserId: true } });
    return new Map(us.map((u) => [u.id, maskAccount(u.email ?? u.portalUserId ?? u.id, actor)]));
  };
  switch (type) {
    case 'players': {
      const rows = await prisma.campaignUser.findMany({
        where: { campaignId: c.id, ...(hasRange ? { joinedAt: range } : {}), ...(opts.status && ['ACTIVE', 'REVIEW', 'BLOCKED'].includes(opts.status) ? { status: opts.status as 'ACTIVE' } : {}) },
        include: { user: true },
        orderBy: { joinedAt: 'asc' },
        take: MAX_EXPORT_ROWS,
      });
      result = {
        headers: ['user_id', 'account_email', 'display_name', 'verified', 'email_verified', 'account_created_at', 'last_login_at', 'status', 'risk_score', 'joined_at'],
        rows: rows.map((r) => [
          r.userId,
          maskAccount(r.user.email ?? r.user.portalUserId ?? r.userId, actor),
          actor.role === 'ANALYST' ? null : r.user.displayName,
          !!r.user.verifiedAt,
          !!r.user.emailVerifiedAt,
          r.user.firstSeenAt,
          r.user.lastLoginAt,
          r.status,
          r.riskScore,
          r.joinedAt,
        ]),
      };
      break;
    }
    case 'referrals': {
      const rows = await prisma.referral.findMany({
        where: { campaignId: c.id, ...(hasRange ? { createdAt: range } : {}), ...(opts.status && ['PENDING', 'VERIFIED', 'QUALIFIED', 'REJECTED', 'REVIEW'].includes(opts.status) ? { status: opts.status as 'REVIEW' } : {}) },
        orderBy: { createdAt: 'asc' },
        take: MAX_EXPORT_ROWS,
      });
      const pid = await users([...new Set(rows.flatMap((r) => [r.inviterId, r.inviteeId]))]);
      result = {
        headers: ['referral_id', 'inviter_account', 'invitee_account', 'status', 'review_reason', 'created_at', 'qualified_at'],
        rows: rows.map((r) => [r.id, pid.get(r.inviterId) ?? '', pid.get(r.inviteeId) ?? '', r.status, r.reviewReason, r.createdAt, r.qualifiedAt]),
      };
      break;
    }
    case 'rewards': {
      const rows = await prisma.rewardGrant.findMany({
        where: { campaignId: c.id, ...(hasRange ? { grantedAt: range } : {}), ...(opts.status && ['AVAILABLE', 'REDEEMING', 'REDEEMED', 'EXPIRED', 'REVIEW', 'CANCELLED'].includes(opts.status) ? { status: opts.status as 'AVAILABLE' } : {}) },
        include: { definition: true },
        orderBy: { grantedAt: 'asc' },
        take: MAX_EXPORT_ROWS,
      });
      const pid = await users([...new Set(rows.map((r) => r.userId))]);
      result = {
        headers: ['grant_id', 'account_email', 'source', 'reward_code', 'reward_name', 'tier', 'status', 'granted_at', 'expires_at'],
        rows: rows.map((g) => [g.id, pid.get(g.userId) ?? '', g.sourceType, g.definition.code, g.definition.name, g.definition.tier, g.status, g.grantedAt, g.expiresAt]),
      };
      break;
    }
    case 'redemptions': {
      const rows = await prisma.redemption.findMany({
        where: { campaignId: c.id, ...(hasRange ? { createdAt: range } : {}), ...(opts.status && ['PENDING', 'VERIFIED', 'PROCESSING', 'REDEEMED', 'REJECTED'].includes(opts.status) ? { state: opts.status as 'PENDING' } : {}) },
        include: { grant: { include: { definition: true } } },
        orderBy: { createdAt: 'asc' },
        take: MAX_EXPORT_ROWS,
      });
      const pid = await users([...new Set(rows.map((r) => r.userId))]);
      result = {
        headers: ['redemption_id', 'account_email', 'reward_code', 'reward_name', 'state', 'portal_email', 'order_ref', 'external_ref', 'attempts', 'created_at', 'updated_at'],
        rows: rows.map((r) => [r.id, pid.get(r.userId) ?? '', r.grant.definition.code, r.grant.definition.name, r.state, actor.role === 'ANALYST' ? (r.portalEmail ? maskAccount(r.portalEmail, actor) : null) : r.portalEmail, r.orderRef, r.externalRef, r.attempts, r.createdAt, r.updatedAt]),
      };
      break;
    }
    case 'challenges': {
      // Tổng hợp theo màn × minigame (không có dữ liệu cá nhân); lọc theo thời điểm bắt đầu minigame
      const rows = await challengeStats(c.id, range);
      result = {
        headers: ['level', 'stage', 'engines', 'started', 'completed', 'completion_rate', 'median_solve_ms'],
        rows: rows.map((s) => [s.level, s.stage, s.engines, s.started, s.completed, s.started ? Number((s.completed / s.started).toFixed(4)) : 0, s.medianSolveMs]),
      };
      break;
    }
    default:
      throw new AppError('NOT_FOUND', 'Loại dữ liệu không hỗ trợ.');
  }
  await audit(prisma, { actorType: 'ADMIN', actorId: actor.id, action: 'EXPORT', entityType: 'export', entityId: type, after: { rows: result.rows.length, from: opts.from ?? null, to: opts.to ?? null, status: opts.status ?? null } });
  return result;
}

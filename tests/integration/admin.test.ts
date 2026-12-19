import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { verifyAdminCredentials } from '@/lib/admin/auth';
import { hashPassword } from '@/lib/admin/password';
import { generateTotpSecret, totp } from '@/lib/admin/totp';
import * as adminServices from '@/lib/admin/services';
import {
  attemptConfigChange,
  campaignTransition,
  exportData,
  getOverview,
  getPlayer,
  listAudit,
  listFinalPrizeOdds,
  listFraud,
  listPlayers,
  listRuns,
  resolveFraud,
  resolveRedemption,
  listRedemptions,
  reviewReferral,
  setParticipantStatus,
} from '@/lib/admin/services';
import type { AdminActor, AdminRole } from '@/lib/admin/rbac';
import { bootstrapCampaign } from '@/lib/campaign/bootstrap';
import { MILESTONES } from '@/lib/campaign/definition';
import type { User } from '@/lib/generated/prisma/client';
import { resetRateLimits } from '@/lib/security/rate-limit';
import { SIGNALS } from '@/lib/security/risk-rules';
import { AppError } from '@/lib/server/errors';
import { clearRewardDefCache } from '@/lib/services/reward-defs';

// Helper cục bộ (không phụ thuộc tests/integration/helpers.ts đang được viết lại cho V2)
async function resetDb(): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`);
  clearRewardDefCache();
  resetRateLimits();
}

async function setupCampaign(state: 'ACTIVE' | 'PAUSED' | 'DRAFT' = 'ACTIVE'): Promise<string> {
  const { campaignId } = await bootstrapCampaign(prisma as never, process.env.CAMPAIGN_SLUG ?? 'noel-2026');
  await prisma.campaign.update({ where: { id: campaignId }, data: { state, configApprovedAt: new Date(), configApprovedBy: 'test' } });
  return campaignId;
}

let userSeq = 0;
async function makeUser(opts: { createdAt?: Date; name?: string } = {}): Promise<User> {
  userSeq++;
  return prisma.user.create({
    data: {
      email: `admin-test-${userSeq}-${Math.random().toString(36).slice(2, 8)}@test.local`,
      verifiedAt: new Date(),
      emailVerifiedAt: new Date(),
      firstSeenAt: opts.createdAt ?? new Date('2025-01-01T00:00:00Z'),
      displayName: opts.name ?? `User ${userSeq}`,
    },
  });
}

/** Tạo một lượt chơi và ghi trực tiếp các minigame đã hoàn thành (fixture cho thống kê admin) */
async function makeRunWithChallenges(campaignId: string, userId: string, done: { level: number; stage: number; solveMs: number }[], inProgress: { level: number; stage: number }[] = []) {
  const grant = await prisma.runGrant.create({ data: { campaignId, userId, source: 'DEFAULT', batch: 0 } });
  const run = await prisma.gameRun.create({ data: { campaignId, userId, grantId: grant.id, runNumber: 1 } });
  const all = [...done.map((d) => ({ ...d, completed: true })), ...inProgress.map((d) => ({ ...d, solveMs: 0, completed: false }))];
  for (const c of all) {
    const puzzle = await prisma.puzzleInstance.create({
      data: {
        runId: run.id,
        level: c.level,
        stage: c.stage,
        engine: 'circuit',
        variant: 'test',
        size: 4,
        publicJson: {},
        solutionJson: {},
        rulesVersion: 'test',
        difficultyVersion: 'test',
        seedInternal: 'test-seed',
        metricsJson: {},
        generatorSource: 'test',
      },
    });
    await prisma.challengeProgress.create({
      data: {
        runId: run.id,
        level: c.level,
        stage: c.stage,
        engine: 'circuit',
        puzzleInstanceId: puzzle.id,
        status: c.completed ? 'COMPLETED' : 'IN_PROGRESS',
        completedAt: c.completed ? new Date() : null,
        solveMs: c.completed ? c.solveMs : null,
      },
    });
  }
  return run.id;
}

const PW = 'admin-test-password-01';

async function makeAdmin(role: AdminRole, opts: { totpSecret?: string; username?: string } = {}): Promise<AdminActor> {
  const a = await prisma.adminUser.create({
    data: { username: opts.username ?? `${role.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}`, passwordHash: hashPassword(PW), role, totpSecret: opts.totpSecret ?? null },
  });
  return { id: a.id, username: a.username, role };
}

async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'OK';
  } catch (e) {
    if (e instanceof AppError) return e.code;
    throw e;
  }
}

let seq = 0;
async function participant(campaignId: string, userId: string) {
  seq++;
  return prisma.campaignUser.create({ data: { campaignId, userId, referralCode: `REF${seq}${Math.random().toString(36).slice(2, 6)}`.toUpperCase() } });
}

describe('Admin (Phase 5)', () => {
  let campaignId: string;
  beforeEach(async () => {
    await resetDb();
    campaignId = await setupCampaign('ACTIVE');
  });

  it('ADMIN-01: không có phiên admin bị chặn ở service guard; Analyst không thao tác được', async () => {
    expect(await code(getOverview(null))).toBe('AUTH_REQUIRED');
    expect(await code(listPlayers(null, {}))).toBe('AUTH_REQUIRED');
    expect(await code(campaignTransition(null, 'pause', { reason: 'xxx', publicNotice: 'bảo trì hệ thống' }))).toBe('AUTH_REQUIRED');
    const analyst = await makeAdmin('ANALYST');
    const u = await makeUser();
    await participant(campaignId, u.id);
    expect(await code(setParticipantStatus(analyst, u.id, 'BLOCKED', 'thử khóa'))).toBe('FORBIDDEN');
    expect(await code(listAudit(analyst, {}))).toBe('FORBIDDEN');
    expect(await code(campaignTransition(analyst, 'pause', { reason: 'xxx', publicNotice: 'bảo trì hệ thống' }))).toBe('FORBIDDEN');
    const operator = await makeAdmin('OPERATOR');
    expect(await code(campaignTransition(operator, 'end', { reason: 'xxx' }))).toBe('FORBIDDEN');
    // Analyst đọc được nhưng PII bị che
    const list = await listPlayers(analyst, {});
    expect(list.rows[0]?.displayName).toBeNull();
    expect(list.rows[0]?.account).not.toBe(u.email);
    expect(list.rows[0]?.account).toContain('…@test.local');
  });

  it('Chỉ admin đọc được số suất và tỷ lệ hiện tại của quà cuối', async () => {
    expect(await code(listFinalPrizeOdds(null))).toBe('AUTH_REQUIRED');
    const analyst = await makeAdmin('ANALYST');
    await prisma.rewardInventory.updateMany({ where: { definition: { code: 'VPS_88' } }, data: { remainingQuantity: 0 } });
    const prizes = await listFinalPrizeOdds(analyst);
    expect(prizes.find((p) => p.code === 'VPS_88')).toMatchObject({ initial: 2, remaining: 0, baseProbability: 0.005, currentProbability: 0 });
    const common = prizes.find((p) => p.code === 'VPS_50_3M');
    expect(common).toMatchObject({ initial: null, remaining: null, baseProbability: 0.237 });
    expect(common?.currentProbability).toBeCloseTo(0.23825, 8);
  });

  it('ADMIN-02: sửa cấu hình khi ACTIVE → CONFIG_LOCKED, có audit; không có hàm sửa tồn kho/xác suất/cấp điểm', async () => {
    const owner = await makeAdmin('OWNER');
    const before = await prisma.rewardInventory.findMany({ orderBy: { rewardDefinitionId: 'asc' } });
    expect(await code(attemptConfigChange(owner, { code: 'VPS_88', weightBp: 9000 }))).toBe('CONFIG_LOCKED');
    const after = await prisma.rewardInventory.findMany({ orderBy: { rewardDefinitionId: 'asc' } });
    expect(after).toEqual(before);
    const log = await prisma.auditLog.findFirst({ where: { action: 'CONFIG_CHANGE_BLOCKED' } });
    expect(log?.actorId).toBe(owner.id);
    const names = Object.keys(adminServices).join(' ');
    expect(names).not.toMatch(/inventory|weight|grantPoints|pickWinner|forceReward|setPoints/i);
  });

  it('PORTAL-CLAIM: quà cấp vào Portal → Chờ xác minh → admin xác minh → đã cấp thưởng (không bỏ qua bước xác minh)', async () => {
    const operator = await makeAdmin('OPERATOR');
    const analyst = await makeAdmin('ANALYST');
    const u = await makeUser();
    await participant(campaignId, u.id);
    const def = await prisma.rewardDefinition.findFirstOrThrow({ where: { campaignId, code: 'FREE_VPS_GOLD' } });
    const grant = await prisma.rewardGrant.create({
      data: { campaignId, userId: u.id, sourceType: 'FINAL', sourceKey: 'test:free-gold', rewardDefinitionId: def.id, status: 'REDEEMING', expiresAt: new Date(Date.now() + 86_400_000) },
    });
    const red = await prisma.redemption.create({ data: { campaignId, rewardGrantId: grant.id, userId: u.id, portalEmail: 'khach.hang@portal.test' } });

    const listed = await listRedemptions(operator, { state: 'PENDING' });
    expect(listed.rows.find((r) => r.id === red.id)).toMatchObject({ needsPortal: true, portalEmail: 'khach.hang@portal.test', verifiedAt: null });
    expect((await listRedemptions(analyst, { state: 'PENDING' })).rows.find((r) => r.id === red.id)?.portalEmail).toBe('kh…@portal.test');
    // Không được cấp/xử lý khi chưa xác minh tài khoản Portal
    expect(await code(resolveRedemption(operator, red.id, { state: 'REDEEMED', reason: 'cấp luôn', externalRef: 'T-1' }))).toBe('CONFLICT');
    expect(await code(resolveRedemption(operator, red.id, { state: 'PROCESSING', reason: 'xử lý' }))).toBe('CONFLICT');
    await resolveRedemption(operator, red.id, { state: 'VERIFIED', reason: 'đã đối soát email trên Portal' });
    const verified = await prisma.redemption.findUniqueOrThrow({ where: { id: red.id } });
    expect(verified.state).toBe('VERIFIED');
    expect(verified.verifiedBy).toBe(operator.id);
    expect(verified.verifiedAt).not.toBeNull();
    await resolveRedemption(operator, red.id, { state: 'REDEEMED', reason: 'đã cấp VPS', externalRef: 'T-2' });
    expect((await prisma.rewardGrant.findUniqueOrThrow({ where: { id: grant.id } })).status).toBe('REDEEMED');
    expect(await prisma.auditLog.count({ where: { action: 'REDEMPTION_VERIFIED', entityId: red.id, actorId: operator.id } })).toBe(1);
  });

  it('PORTAL-CLAIM: admin từ chối khi chưa xác minh → quà trở lại cho người chơi gửi lại', async () => {
    const operator = await makeAdmin('OPERATOR');
    const u = await makeUser();
    await participant(campaignId, u.id);
    const def = await prisma.rewardDefinition.findFirstOrThrow({ where: { campaignId, code: 'FREE_VPS_AMD' } });
    const grant = await prisma.rewardGrant.create({
      data: { campaignId, userId: u.id, sourceType: 'FINAL', sourceKey: 'test:free-amd', rewardDefinitionId: def.id, status: 'REDEEMING', expiresAt: new Date(Date.now() + 86_400_000) },
    });
    const red = await prisma.redemption.create({ data: { campaignId, rewardGrantId: grant.id, userId: u.id, portalEmail: 'sai@portal.test' } });
    await resolveRedemption(operator, red.id, { state: 'REJECTED', reason: 'không tìm thấy tài khoản Portal' });
    expect((await prisma.rewardGrant.findUniqueOrThrow({ where: { id: grant.id } })).status).toBe('AVAILABLE');
  });

  it('ADMIN-03: operator xử lý đổi quà → audit có actor, action, reason, created_at', async () => {
    const operator = await makeAdmin('OPERATOR');
    const u = await makeUser();
    await participant(campaignId, u.id);
    const def = await prisma.rewardDefinition.findFirstOrThrow({ where: { campaignId, sourceType: 'MILESTONE' } });
    const grant = await prisma.rewardGrant.create({
      data: { campaignId, userId: u.id, sourceType: 'MILESTONE', sourceKey: 'test:BRONZE', rewardDefinitionId: def.id, status: 'REDEEMING', expiresAt: new Date(Date.now() + 86_400_000) },
    });
    const red = await prisma.redemption.create({ data: { campaignId, rewardGrantId: grant.id, userId: u.id, orderRef: 'ORD-1' } });

    expect(await code(resolveRedemption(operator, red.id, { state: 'REDEEMED', reason: 'đã xử lý' }))).toBe('VALIDATION_FAILED');
    expect(await code(resolveRedemption(operator, red.id, { state: 'PROCESSING', reason: '' }))).toBe('VALIDATION_FAILED');
    await resolveRedemption(operator, red.id, { state: 'PROCESSING', reason: 'đang kiểm tra' });
    await resolveRedemption(operator, red.id, { state: 'REDEEMED', reason: 'đã áp dụng trên Portal', externalRef: 'TICKET-77' });
    expect(await code(resolveRedemption(operator, red.id, { state: 'REJECTED', reason: 'thử lại' }))).toBe('CONFLICT');

    const g = await prisma.rewardGrant.findUniqueOrThrow({ where: { id: grant.id } });
    expect(g.status).toBe('REDEEMED');
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: 'REDEMPTION_REDEEMED', entityId: red.id } });
    expect(log.actorType).toBe('ADMIN');
    expect(log.actorId).toBe(operator.id);
    expect(log.reason).toBe('đã áp dụng trên Portal');
    expect(log.createdAt).toBeInstanceOf(Date);
    // audit append-only
    await expect(prisma.auditLog.delete({ where: { id: log.id } })).rejects.toThrow();
  });

  it('duyệt 10 referral REVIEW → đúng 1 lượt bổ sung; từ chối không thu hồi lượt', async () => {
    const operator = await makeAdmin('OPERATOR');
    const inviter = await makeUser();
    await participant(campaignId, inviter.id);
    const refs: string[] = [];
    for (let i = 0; i < 11; i++) {
      const invitee = await makeUser({ createdAt: new Date() });
      await participant(campaignId, invitee.id);
      const r = await prisma.referral.create({ data: { campaignId, inviterId: inviter.id, inviteeId: invitee.id, status: 'REVIEW', attributedAt: new Date(), reviewReason: 'SAME_DEVICE' } });
      refs.push(r.id);
    }
    let total = 0;
    for (const id of refs.slice(0, 10)) total += (await reviewReferral(operator, id, 'APPROVE', 'đã kiểm tra')).newGrants;
    expect(total).toBe(1);
    // duyệt lại cùng referral → CONFLICT, không cấp thêm
    expect(await code(reviewReferral(operator, refs[0]!, 'APPROVE', 'lặp lại'))).toBe('CONFLICT');
    await reviewReferral(operator, refs[10]!, 'REJECT', 'tài khoản ảo');
    const grants = await prisma.runGrant.count({ where: { campaignId, userId: inviter.id, source: 'REFERRAL' } });
    expect(grants).toBe(1);
    expect(await prisma.referral.count({ where: { campaignId, inviterId: inviter.id, status: 'QUALIFIED' } })).toBe(10);
  });

  it('khóa tài khoản admin sau 5 lần sai mật khẩu (kể cả khi lần 6 đúng)', async () => {
    const a = await makeAdmin('OPERATOR', { username: 'lockme' });
    const t0 = new Date('2026-12-18T02:00:00Z');
    for (let i = 0; i < 5; i++) expect(await code(verifyAdminCredentials('lockme', 'wrong-password-x', undefined, t0))).toBe('AUTH_REQUIRED');
    expect(await code(verifyAdminCredentials('lockme', PW, undefined, t0))).toBe('RATE_LIMITED');
    expect((await prisma.adminUser.findUniqueOrThrow({ where: { id: a.id } })).lockedUntil).not.toBeNull();
    expect(await prisma.auditLog.count({ where: { action: 'ADMIN_LOGIN_LOCKED', actorId: a.id } })).toBe(1);
    // sau 15 phút đăng nhập lại được
    const actor = await verifyAdminCredentials('lockme', PW, undefined, new Date(t0.getTime() + 15 * 60_000 + 1000));
    expect(actor.role).toBe('OPERATOR');
    // tài khoản không tồn tại → cùng thông báo chung
    expect(await code(verifyAdminCredentials('nobody', PW, undefined, t0))).toBe('AUTH_REQUIRED');
  });

  it('TOTP: bắt buộc khi đã thiết lập; mã đúng qua, mã sai/thiếu bị từ chối', async () => {
    const secret = generateTotpSecret();
    await makeAdmin('OWNER', { username: 'mfa', totpSecret: secret });
    const now = new Date('2026-12-18T03:00:00Z');
    expect(await code(verifyAdminCredentials('mfa', PW, undefined, now))).toBe('AUTH_REQUIRED');
    const right = totp(secret, now.getTime());
    const wrong = String((Number(right) + 1) % 1_000_000).padStart(6, '0');
    expect(await code(verifyAdminCredentials('mfa', PW, wrong, now))).toBe('AUTH_REQUIRED');
    expect(await code(verifyAdminCredentials('mfa', PW, right, now))).toBe('OK');
  });

  it('vòng đời chiến dịch (Owner) có audit; pause cần thông báo công khai', async () => {
    const owner = await makeAdmin('OWNER');
    expect(await code(campaignTransition(owner, 'pause', { reason: 'bảo trì' }))).toBe('VALIDATION_FAILED');
    await campaignTransition(owner, 'pause', { reason: 'bảo trì', publicNotice: 'Hệ thống bảo trì 30 phút.' });
    expect((await prisma.campaign.findUniqueOrThrow({ where: { id: campaignId } })).state).toBe('PAUSED');
    expect(await code(campaignTransition(owner, 'activate', { reason: 'thử' }))).toBe('CONFLICT');
    await campaignTransition(owner, 'resume', { reason: 'xong bảo trì' });
    expect(await prisma.auditLog.count({ where: { action: { in: ['CAMPAIGN_PAUSE', 'CAMPAIGN_RESUME'] }, actorId: owner.id } })).toBe(2);
  });

  it('export CSV: có audit EXPORT, không chứa cột token/seed/IP', async () => {
    const owner = await makeAdmin('OWNER');
    const u = await makeUser({ name: '=cmd|calc' });
    await participant(campaignId, u.id);
    const out = await exportData(owner, 'players', {});
    expect(out.rows.length).toBe(1);
    expect(out.headers.join(',')).not.toMatch(/token|seed|ip/i);
    expect(await prisma.auditLog.count({ where: { action: 'EXPORT', actorId: owner.id } })).toBe(1);
  });

  it('khóa người chơi có audit và lý do bắt buộc', async () => {
    const operator = await makeAdmin('OPERATOR');
    const u = await makeUser();
    await participant(campaignId, u.id);
    expect(await code(setParticipantStatus(operator, u.id, 'BLOCKED', ''))).toBe('VALIDATION_FAILED');
    await setParticipantStatus(operator, u.id, 'BLOCKED', 'nghi gian lận');
    expect((await prisma.campaignUser.findFirstOrThrow({ where: { userId: u.id } })).status).toBe('BLOCKED');
    expect(await prisma.auditLog.count({ where: { entityId: u.id, actorId: operator.id } })).toBeGreaterThan(0);
  });
});

describe('Admin V2: thống kê minigame, tín hiệu rủi ro, kết luận hồ sơ', () => {
  let campaignId: string;
  beforeEach(async () => {
    await resetDb();
    campaignId = await setupCampaign('ACTIVE');
  });

  async function milestoneDefId(code: string): Promise<string> {
    return (await prisma.rewardDefinition.findFirstOrThrow({ where: { campaignId, code } })).id;
  }

  async function heldGrant(userId: string, key: string, status: 'REVIEW' | 'AVAILABLE' = 'REVIEW') {
    const m = MILESTONES.find((x) => x.key === key)!;
    return prisma.rewardGrant.create({
      data: { campaignId, userId, sourceType: 'MILESTONE', sourceKey: key, rewardDefinitionId: await milestoneDefId(m.code), status, expiresAt: new Date(Date.now() + 7 * 86_400_000) },
    });
  }

  async function referral(inviterId: string, inviteeId: string, status: 'REVIEW' | 'QUALIFIED' | 'VERIFIED', reviewReason: string | null = null) {
    return prisma.referral.create({
      data: { campaignId, inviterId, inviteeId, status, attributedAt: new Date(), reviewReason, qualifiedAt: status === 'QUALIFIED' ? new Date() : null },
    });
  }

  /** Người mời có `qualified` referral hợp lệ sẵn */
  async function inviterWithQualified(qualified: number): Promise<User> {
    const inviter = await makeUser();
    await participant(campaignId, inviter.id);
    for (let i = 0; i < qualified; i++) {
      const inv = await makeUser({ createdAt: new Date() });
      await participant(campaignId, inv.id);
      await referral(inviter.id, inv.id, 'QUALIFIED');
    }
    return inviter;
  }

  it('tổng quan / chi tiết người chơi / lượt chơi / export dùng challenge_progress (v4: điểm = 30 × màn)', async () => {
    const owner = await makeAdmin('OWNER');
    const u = await makeUser();
    await participant(campaignId, u.id);
    const runId = await makeRunWithChallenges(
      campaignId,
      u.id,
      [
        { level: 1, stage: 1, solveMs: 30_000 },
        { level: 2, stage: 1, solveMs: 60_000 },
      ],
      [{ level: 3, stage: 1 }],
    );

    const o = await getOverview(owner);
    expect(o).not.toHaveProperty('checkinsByDay');
    expect(o.levelFunnel).toEqual([
      { level: 1, started: 1, completed: 1, completionRate: 1, medianSolveSec: 30 },
      { level: 2, started: 1, completed: 1, completionRate: 1, medianSolveSec: 60 },
      { level: 3, started: 1, completed: 0, completionRate: 0, medianSolveSec: null },
    ]);
    expect(o.challengesCompleted).toBe(2);
    expect(o.challengeFunnel.find((s) => s.level === 3 && s.stage === 1)).toMatchObject({ started: 1, completed: 0, medianSolveSec: null });

    const p = await getPlayer(owner, u.id);
    expect(p).not.toHaveProperty('checkins');
    expect(p.runs).toHaveLength(1);
    expect(p.runs[0]).toMatchObject({ id: runId, challengesCompleted: 2, levelsCompleted: 2, score: 60 });
    expect(p.user.emailVerified).toBe(true);
    expect(p.user.hasPassword).toBe(false);
    expect(p.user.account).toBe(u.email);
    expect(p.participant.riskScore).toBe(0);

    const runs = await listRuns(owner, {});
    expect(runs.rows[0]).toMatchObject({ challengesCompleted: 2, levelsCompleted: 2, score: 60 });

    const players = await listPlayers(owner, {});
    expect(players.rows[0]).toMatchObject({ challengesCompleted: 2, riskScore: 0, runs: 1 });

    const ex = await exportData(owner, 'challenges', {});
    expect(ex.headers).toEqual(['level', 'stage', 'engines', 'started', 'completed', 'completion_rate', 'median_solve_ms']);
    expect(ex.rows).toHaveLength(3);
    expect(ex.rows[0]).toEqual([1, 1, 'circuit', 1, 1, 1, 30_000]);
    expect(ex.rows[2]).toEqual([3, 1, 'circuit', 1, 0, 0, null]);
    expect(await code(exportData(owner, 'checkins' as never, {}))).toBe('NOT_FOUND');
  });

  it('listFraud / getPlayer: kèm riskScore, trạng thái tham gia và tín hiệu với nhãn tiếng Việt', async () => {
    const analyst = await makeAdmin('ANALYST');
    const u = await makeUser();
    await participant(campaignId, u.id);
    await prisma.campaignUser.update({ where: { campaignId_userId: { campaignId, userId: u.id } }, data: { status: 'REVIEW', riskScore: 65 } });
    await prisma.riskSignal.createMany({
      data: [
        { campaignId, userId: u.id, kind: 'DEVICE_SHARED', weight: 25, dedupeKey: 'DEVICE_SHARED:t1', details: { accounts: 4 } },
        { campaignId, userId: u.id, kind: 'REFERRAL_SAME_DEVICE', weight: 40, dedupeKey: 'REFERRAL_SAME_DEVICE:t1', details: { referralId: 'x' } },
      ],
    });
    await prisma.fraudReview.create({ data: { campaignId, userId: u.id, reasonCode: 'RISK_MULTI_SIGNAL', details: { score: 65 } } });

    const list = await listFraud(analyst, { state: 'OPEN' });
    expect(list.rows).toHaveLength(1);
    const row = list.rows[0]!;
    expect(row.riskScore).toBe(65);
    expect(row.participantStatus).toBe('REVIEW');
    expect(row.account).not.toBe(u.email); // Analyst bị che PII
    expect(row.signals.map((s) => s.label).sort()).toEqual([SIGNALS.DEVICE_SHARED.label, SIGNALS.REFERRAL_SAME_DEVICE.label].sort());
    expect(row.signals.find((s) => s.kind === 'DEVICE_SHARED')).toMatchObject({ weight: 25, details: { accounts: 4 } });

    const p = await getPlayer(analyst, u.id);
    expect(p.signals).toHaveLength(2);
    expect(p.signals.every((s) => s.label !== s.kind)).toBe(true);
  });

  it('CLEARED (RISK_MULTI_SIGNAL): mở lại tài khoản, trả quà tạm giữ, referral REVIEW → QUALIFIED và cấp lượt khi đủ 10', async () => {
    const operator = await makeAdmin('OPERATOR');
    const inviter = await inviterWithQualified(9);
    await prisma.campaignUser.update({ where: { campaignId_userId: { campaignId, userId: inviter.id } }, data: { status: 'REVIEW', riskScore: 70 } });
    const invitee = await makeUser({ createdAt: new Date() });
    await participant(campaignId, invitee.id);
    const held = await referral(inviter.id, invitee.id, 'REVIEW', 'INVITER_UNDER_REVIEW');
    const g1 = await heldGrant(inviter.id, 'BRONZE');
    const g2 = await heldGrant(inviter.id, 'SILVER');
    const review = await prisma.fraudReview.create({ data: { campaignId, userId: inviter.id, reasonCode: 'RISK_MULTI_SIGNAL', details: { score: 70 } } });
    const invBefore = await prisma.rewardInventory.findMany({ orderBy: { id: 'asc' } });

    expect(await code(resolveFraud(operator, review.id, 'CLEARED', ''))).toBe('VALIDATION_FAILED');
    const res = await resolveFraud(operator, review.id, 'CLEARED', 'đã xác minh với khách hàng');
    expect(res).toMatchObject({ state: 'CLEARED', participantStatus: 'ACTIVE', releasedGrants: 2, qualifiedReferrals: 1, heldReferrals: 0, newRunGrants: 1 });

    expect((await prisma.campaignUser.findFirstOrThrow({ where: { campaignId, userId: inviter.id } })).status).toBe('ACTIVE');
    for (const g of [g1, g2]) expect((await prisma.rewardGrant.findUniqueOrThrow({ where: { id: g.id } })).status).toBe('AVAILABLE');
    const ref = await prisma.referral.findUniqueOrThrow({ where: { id: held.id } });
    expect(ref.status).toBe('QUALIFIED');
    expect(ref.qualifiedAt).not.toBeNull();
    expect(await prisma.runGrant.count({ where: { campaignId, userId: inviter.id, source: 'REFERRAL' } })).toBe(1);
    const fr = await prisma.fraudReview.findUniqueOrThrow({ where: { id: review.id } });
    expect(fr.state).toBe('CLEARED');
    expect(fr.reviewerId).toBe(operator.id);
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: 'FRAUD_CLEARED', entityId: review.id } });
    expect(log.actorId).toBe(operator.id);
    expect(log.reason).toBe('đã xác minh với khách hàng');
    // không đụng tồn kho/xác suất
    expect(await prisma.rewardInventory.findMany({ orderBy: { id: 'asc' } })).toEqual(invBefore);
    // xử lý lại → CONFLICT, không cấp thêm
    expect(await code(resolveFraud(operator, review.id, 'CLEARED', 'lặp lại'))).toBe('CONFLICT');
    expect(await prisma.runGrant.count({ where: { campaignId, userId: inviter.id, source: 'REFERRAL' } })).toBe(1);
  });

  it('CLEARED (REFERRAL_*): chỉ referral trong hồ sơ được tính; referral khác vẫn REVIEW', async () => {
    const operator = await makeAdmin('OPERATOR');
    const inviter = await inviterWithQualified(9);
    const a = await makeUser({ createdAt: new Date() });
    const b = await makeUser({ createdAt: new Date() });
    await participant(campaignId, a.id);
    await participant(campaignId, b.id);
    const ra = await referral(inviter.id, a.id, 'REVIEW', 'SAME_DEVICE_AS_INVITER');
    const rb = await referral(inviter.id, b.id, 'REVIEW', 'INVITEE_DEVICE_CLUSTER');
    const review = await prisma.fraudReview.create({
      data: { campaignId, userId: inviter.id, reasonCode: 'REFERRAL_SAME_DEVICE_AS_INVITER', details: { referralId: ra.id, inviteeId: a.id } },
    });
    await prisma.fraudReview.create({ data: { campaignId, userId: inviter.id, reasonCode: 'REFERRAL_INVITEE_DEVICE_CLUSTER', details: { referralId: rb.id, inviteeId: b.id } } });

    const res = await resolveFraud(operator, review.id, 'CLEARED', 'cùng gia đình, hợp lệ');
    expect(res).toMatchObject({ qualifiedReferrals: 1, newRunGrants: 1, participantStatus: 'ACTIVE' });
    expect((await prisma.referral.findUniqueOrThrow({ where: { id: ra.id } })).status).toBe('QUALIFIED');
    expect((await prisma.referral.findUniqueOrThrow({ where: { id: rb.id } })).status).toBe('REVIEW');
  });

  it('CLEARED nhưng còn hồ sơ OPEN khác → tài khoản và quà vẫn tạm giữ', async () => {
    const operator = await makeAdmin('OPERATOR');
    const u = await makeUser();
    await participant(campaignId, u.id);
    await prisma.campaignUser.update({ where: { campaignId_userId: { campaignId, userId: u.id } }, data: { status: 'REVIEW' } });
    const g = await heldGrant(u.id, 'BRONZE');
    const first = await prisma.fraudReview.create({ data: { campaignId, userId: u.id, reasonCode: 'RISK_MULTI_SIGNAL' } });
    await prisma.fraudReview.create({ data: { campaignId, userId: u.id, reasonCode: 'MANUAL_CHECK' } });
    const res = await resolveFraud(operator, first.id, 'CLEARED', 'hồ sơ 1 ổn');
    expect(res).toMatchObject({ participantStatus: 'REVIEW', releasedGrants: 0 });
    expect((await prisma.campaignUser.findFirstOrThrow({ where: { campaignId, userId: u.id } })).status).toBe('REVIEW');
    expect((await prisma.rewardGrant.findUniqueOrThrow({ where: { id: g.id } })).status).toBe('REVIEW');
  });

  it('CONFIRMED: từ chối referral REVIEW liên quan, hủy quà tạm giữ, giữ nguyên trạng thái REVIEW', async () => {
    const operator = await makeAdmin('OPERATOR');
    const u = await makeUser();
    await participant(campaignId, u.id);
    await prisma.campaignUser.update({ where: { campaignId_userId: { campaignId, userId: u.id } }, data: { status: 'REVIEW', riskScore: 80 } });
    const other = await inviterWithQualified(9);
    const invitee = await makeUser({ createdAt: new Date() });
    await participant(campaignId, invitee.id);
    const asInviter = await referral(u.id, invitee.id, 'REVIEW', 'INVITER_UNDER_REVIEW');
    const asInvitee = await referral(other.id, u.id, 'REVIEW', 'INVITEE_UNDER_REVIEW');
    const held = await heldGrant(u.id, 'BRONZE');
    const kept = await heldGrant(u.id, 'SILVER', 'AVAILABLE');
    const review = await prisma.fraudReview.create({ data: { campaignId, userId: u.id, reasonCode: 'RISK_MULTI_SIGNAL' } });
    const invBefore = await prisma.rewardInventory.findMany({ orderBy: { id: 'asc' } });

    const res = await resolveFraud(operator, review.id, 'CONFIRMED', 'cụm tài khoản ảo');
    expect(res).toMatchObject({ state: 'CONFIRMED', participantStatus: 'REVIEW', rejectedReferrals: 2, cancelledGrants: 1 });
    expect((await prisma.referral.findUniqueOrThrow({ where: { id: asInviter.id } })).status).toBe('REJECTED');
    expect((await prisma.referral.findUniqueOrThrow({ where: { id: asInvitee.id } })).status).toBe('REJECTED');
    expect((await prisma.rewardGrant.findUniqueOrThrow({ where: { id: held.id } })).status).toBe('CANCELLED');
    expect((await prisma.rewardGrant.findUniqueOrThrow({ where: { id: kept.id } })).status).toBe('AVAILABLE');
    expect((await prisma.campaignUser.findFirstOrThrow({ where: { campaignId, userId: u.id } })).status).toBe('REVIEW');
    expect(await prisma.runGrant.count({ where: { campaignId, source: 'REFERRAL' } })).toBe(0);
    expect(await prisma.rewardInventory.findMany({ orderBy: { id: 'asc' } })).toEqual(invBefore);
    expect(await prisma.auditLog.count({ where: { action: 'FRAUD_CONFIRMED', entityId: review.id, actorId: operator.id } })).toBe(1);
  });

  it('Analyst không được kết luận hồ sơ', async () => {
    const analyst = await makeAdmin('ANALYST');
    const u = await makeUser();
    await participant(campaignId, u.id);
    const review = await prisma.fraudReview.create({ data: { campaignId, userId: u.id, reasonCode: 'RISK_MULTI_SIGNAL' } });
    expect(await code(resolveFraud(analyst, review.id, 'CLEARED', 'thử'))).toBe('FORBIDDEN');
    expect((await prisma.fraudReview.findUniqueOrThrow({ where: { id: review.id } })).state).toBe('OPEN');
  });
});

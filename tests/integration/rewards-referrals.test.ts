import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { claimFinal, requestRedemption, treasureInfo } from '@/lib/services/rewards';
import { grantExtraRuns, recordReferralOnLogin, referralSummary, tryQualifyReferralForInvitee } from '@/lib/services/referrals';
import { getDashboard } from '@/lib/services/dashboard';
import { ensureParticipant } from '@/lib/services/participants';
import { markIdentityVerified } from '@/lib/auth/verify';
import { startRun } from '@/lib/services/runs';
import { getCampaign } from '@/lib/campaign/service';
import { withTx } from '@/lib/server/tx';
import { POINTS, REFERRAL } from '@/lib/campaign/definition';
import { completeChallenges, completeLevels, makeEligibleRunFixture, makeUser, resetDb, setupCampaign, vn } from './helpers';

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'OK';
  } catch (e) {
    return (e as { code?: string }).code ?? String(e);
  }
};
const NOW = vn('2026-12-25 12:00');
let campaignId = '';

beforeEach(async () => {
  await resetDb();
  campaignId = await setupCampaign();
});

async function setStock(code: string, remaining: number) {
  const def = await prisma.rewardDefinition.findFirstOrThrow({ where: { code } });
  await prisma.rewardInventory.update({ where: { rewardDefinitionId: def.id }, data: { remainingQuantity: remaining } });
}
const stock = async (c: string) => (await prisma.rewardInventory.findFirstOrThrow({ where: { definition: { code: c } } })).remainingQuantity;

describe('Quà cuối', () => {
  it('PRIZE-01: chưa đủ 240 điểm / thiếu minigame → không phát quà', async () => {
    const u = await makeUser();
    const runId = await makeEligibleRunFixture(campaignId, u.id, 7); // 210 điểm, thiếu 1 màn
    expect(await code(claimFinal(u, runId, NOW))).toBe('FINAL_NOT_ELIGIBLE');
    expect(await prisma.rewardGrant.count({ where: { sourceType: 'FINAL' } })).toBe(0);
  });

  it('AUTH-01/04: người khác không nhận quà thay; chưa xác thực bị chặn', async () => {
    const a = await makeUser();
    const b = await makeUser();
    const runId = await makeEligibleRunFixture(campaignId, a.id);
    expect(await code(claimFinal(b, runId, NOW))).toBe('NOT_FOUND');
    const unv = await prisma.user.update({ where: { id: a.id }, data: { verifiedAt: null } });
    expect(await code(claimFinal(unv, runId, NOW))).toBe('ACCOUNT_NOT_VERIFIED');
  });

  it('PRIZE-02 + PRIZE-07: nhiều request đồng thời cùng lượt → 1 quà, tối đa 1 lần trừ kho; gọi lại trả đúng quà cũ', async () => {
    const u = await makeUser();
    const runId = await makeEligibleRunFixture(campaignId, u.id);
    // RNG luôn chọn VPS_88 (r1=70) để kiểm tra trừ kho
    const rs = await Promise.all(Array.from({ length: 15 }, () => claimFinal(u, runId, NOW, () => 70)));
    expect(new Set(rs.map((r) => r.reward.id)).size).toBe(1);
    expect(rs.filter((r) => !r.alreadyClaimed)).toHaveLength(1);
    expect(await prisma.rewardGrant.count({ where: { sourceType: 'FINAL' } })).toBe(1);
    expect(await stock('VPS_88')).toBe(1);
    const again = await claimFinal(u, runId, NOW);
    expect(again.alreadyClaimed).toBe(true);
    expect(again.reward.id).toBe(rs[0]!.reward.id);
    const run = await prisma.gameRun.findUniqueOrThrow({ where: { id: runId } });
    expect(run.status).toBe('FINAL_CLAIMED');
  });

  it('PRIZE-03 / LOAD-01: 50 người cạnh tranh quà còn đúng 1 suất → chỉ 1 người nhận, kho không âm', async () => {
    for (const c of ['FREE_CLOUD_PLATINUM', 'FREE_VPS_AMD', 'FREE_VPS_PLATINUM', 'FREE_VPS_GOLD', 'VPS_70_1M', 'CLOUD_60_1M']) await setStock(c, 0);
    await setStock('VPS_88', 1);
    const users = await Promise.all(Array.from({ length: 50 }, () => makeUser()));
    const runs: string[] = [];
    for (const u of users) runs.push(await makeEligibleRunFixture(campaignId, u.id));
    // RNG ép "trúng" quà giới hạn đầu tiên còn hàng nếu có thể (r1=0)
    const results = await Promise.all(users.map((u, i) => claimFinal(u, runs[i]!, NOW, (m) => (m === 10000 ? 0 : 0))));
    const winners = results.filter((r) => r.reward.code === 'VPS_88');
    expect(winners).toHaveLength(1);
    expect(results.every((r) => ['VPS_88', 'VPS_50_3M'].includes(r.reward.code))).toBe(true);
    expect(await stock('VPS_88')).toBe(0);
    expect(await prisma.rewardGrant.count({ where: { sourceType: 'FINAL' } })).toBe(50);
    const audits = await prisma.auditLog.count({ where: { action: 'FINAL_REWARD_GRANTED' } });
    expect(audits).toBe(50);
  });

  it('PRIZE-05: tất cả quà giới hạn hết → 100% lượt hợp lệ nhận quà không giới hạn', async () => {
    for (const c of ['FREE_CLOUD_PLATINUM', 'FREE_VPS_AMD', 'FREE_VPS_PLATINUM', 'FREE_VPS_GOLD', 'VPS_88', 'VPS_70_1M', 'CLOUD_60_1M']) await setStock(c, 0);
    const u = await makeUser();
    const runId = await makeEligibleRunFixture(campaignId, u.id);
    const r = await claimFinal(u, runId, NOW, () => 0);
    expect(r.reward.tier).toBe('COMMON');
    const info = await treasureInfo(u, runId, NOW);
    const sum = info.prizes.reduce((s, p) => s + p.currentProbability, 0);
    expect(sum).toBeCloseTo(1, 8);
    expect(info.prizes.filter((p) => p.limited).every((p) => p.currentProbability === 0 && p.soldOut)).toBe(true);
    // Không lộ số lượng / tồn kho cho người chơi
    expect(JSON.stringify(info.prizes)).not.toMatch(/quantity|remaining/);
  });

  it('PRIZE-06: tài khoản đã có FREE → lượt khác không thể nhận FREE thứ hai', async () => {
    const u = await makeUser();
    const run1 = await makeEligibleRunFixture(campaignId, u.id);
    const r1 = await claimFinal(u, run1, NOW, () => 0);
    expect(r1.reward.code).toBe('FREE_CLOUD_PLATINUM');
    const run2 = await makeEligibleRunFixture(campaignId, u.id, POINTS.totalChallenges, 2);
    const r2 = await claimFinal(u, run2, NOW, () => 0); // r1=0 lẽ ra là FREE → bị loại
    expect(r2.reward.code.startsWith('FREE_')).toBe(false);
    expect(await prisma.freeRewardClaim.count({ where: { userId: u.id } })).toBe(1);
  });

  it('PRIZE-08: lỗi trước commit → không cấp quà, không trừ kho; thử lại an toàn', async () => {
    const u = await makeUser();
    const runId = await makeEligibleRunFixture(campaignId, u.id);
    let calls = 0;
    const failing = () => {
      calls++;
      throw new Error('simulated crash before commit');
    };
    await expect(claimFinal(u, runId, NOW, failing)).rejects.toThrow();
    expect(calls).toBe(1);
    expect(await prisma.rewardGrant.count({ where: { sourceType: 'FINAL' } })).toBe(0);
    expect(await stock('VPS_88')).toBe(2);
    const ok = await claimFinal(u, runId, NOW, () => 70);
    expect(ok.reward.code).toBe('VPS_88');
    expect(await stock('VPS_88')).toBe(1);
  });

  it('DATE-02: hết chương trình → không nhận quà cuối mới', async () => {
    const u = await makeUser();
    const runId = await makeEligibleRunFixture(campaignId, u.id);
    expect(await code(claimFinal(u, runId, vn('2026-12-26 00:00:00')))).toBe('CAMPAIGN_ENDED');
  });

  it('Cấu hình chưa phê duyệt → không phát quà', async () => {
    await prisma.campaign.updateMany({ data: { configApprovedAt: null } });
    const u = await makeUser();
    const runId = await makeEligibleRunFixture(campaignId, u.id);
    expect(await code(claimFinal(u, runId, NOW))).toBe('CAMPAIGN_NOT_ACTIVE');
  });

  it('DB chặn tồn kho âm (CHECK constraint)', async () => {
    const def = await prisma.rewardDefinition.findFirstOrThrow({ where: { code: 'VPS_88' } });
    await expect(prisma.rewardInventory.update({ where: { rewardDefinitionId: def.id }, data: { remainingQuantity: -1 } })).rejects.toThrow();
    await expect(prisma.rewardInventory.update({ where: { rewardDefinitionId: def.id }, data: { remainingQuantity: 6 } })).rejects.toThrow();
  });
});

describe('Yêu cầu đổi quà thủ công của dữ liệu cũ', () => {
  beforeEach(async () => {
    await prisma.rewardDefinition.updateMany({ where: { campaignId, isFree: true }, data: { codeMode: 'NONE' } });
  });
  it('REDEEM-01: quá hạn / không thuộc sở hữu → từ chối', async () => {
    const a = await makeUser();
    const b = await makeUser();
    const runId = await makeEligibleRunFixture(campaignId, a.id);
    const r = await claimFinal(a, runId, NOW, () => 0);
    expect(await code(requestRedemption(b, r.reward.id, {}, NOW))).toBe('NOT_FOUND');
    expect(await code(requestRedemption(a, r.reward.id, {}, vn('2026-12-26 00:00')))).toBe('REWARD_EXPIRED');
    // Quà cuối với RNG này là dịch vụ FREE → cấp vào Portal → bắt buộc email Portal
    expect(r.reward.code).toBe('FREE_CLOUD_PLATINUM');
    expect(r.reward.needsPortal).toBe(true);
    expect(await code(requestRedemption(a, r.reward.id, { orderRef: 'ord-123' }, NOW))).toBe('VALIDATION_FAILED');
    const ok = await requestRedemption(a, r.reward.id, { orderRef: 'ord-123', portalEmail: 'khach@portal.test' }, NOW);
    expect(ok.status).toBe('REDEEMING');
    expect(ok.redemption?.state).toBe('PENDING'); // "Chờ xác minh" — game KHÔNG tự xác minh Portal
    expect(ok.redemption?.portalEmail).toBe('khach@portal.test');
  });

  it('REDEEM-02: 2 quà cùng một đơn → chỉ một quyền lợi; quà mốc dùng mã trực tiếp, không qua hàng đợi', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    await completeChallenges(u, r.runId, 3, NOW); // 90 điểm → 2 quà mốc (voucher mã chung)
    const milestones = await prisma.rewardGrant.findMany({ where: { userId: u.id } });
    expect(milestones).toHaveLength(2);
    expect(await code(requestRedemption(u, milestones[0]!.id, { orderRef: 'ORD-0' }, NOW))).toBe('REWARD_NOT_REDEEMABLE');
    // Hai quà dịch vụ (dữ liệu dựng sẵn) cùng một mã đơn
    const defs = await prisma.rewardDefinition.findMany({ where: { campaignId, code: { in: ['FREE_VPS_AMD', 'FREE_VPS_GOLD'] } } });
    const grants = await Promise.all(
      defs.map((d, i) =>
        prisma.rewardGrant.create({ data: { campaignId, userId: u.id, sourceType: 'FINAL', sourceKey: `test:${i}`, rewardDefinitionId: d.id, expiresAt: new Date('2027-01-01T00:00:00Z') } }),
      ),
    );
    await requestRedemption(u, grants[0]!.id, { orderRef: 'ORD-1', portalEmail: 'khach@portal.test' }, NOW);
    expect(await code(requestRedemption(u, grants[1]!.id, { orderRef: 'ord-1', portalEmail: 'khach@portal.test' }, NOW))).toBe('ORDER_NOT_ELIGIBLE');
  });
});

describe('Referral', () => {
  async function inviterWithCode(verified = true) {
    const inviter = await makeUser({ name: 'Inviter', verified });
    const c = await getCampaign();
    const p = await ensureParticipant(c, inviter, vn('2026-12-18 08:00'));
    return { inviter, code: p.referralCode };
  }
  async function newInvitee(code: string, at: Date, opts: { verified?: boolean; createdAt?: Date } = {}) {
    const createdAt = opts.createdAt ?? new Date(at.getTime() + 60_000);
    const u = await makeUser({ verified: opts.verified, createdAt });
    await recordReferralOnLogin(u, true, { code, at: at.getTime() }, new Date(createdAt.getTime() + 1000));
    return u;
  }
  async function qualify(invitee: Awaited<ReturnType<typeof makeUser>>) {
    const now = vn('2026-12-20 10:00');
    const r = await startRun(invitee, now);
    await completeLevels(invitee, r.runId, REFERRAL.qualifyingLevels, now); // đủ 3 màn đầu (v4)
  }

  it('REF-01/02: 4 bạn chưa có lượt thưởng, đủ 5 cấp một lượt, 10 vẫn chỉ có một lượt', async () => {
    const { inviter, code: refCode } = await inviterWithCode();
    const at = vn('2026-12-19 10:00');
    const invitees: Awaited<ReturnType<typeof makeUser>>[] = [];
    for (let i = 0; i < 10; i++) invitees.push(await newInvitee(refCode, at));
    for (const invitee of invitees.slice(0, 4)) await qualify(invitee);
    expect(await referralSummary(inviter, refCode)).toMatchObject({ qualified: 4, extraRunsEarned: 0, progressToNext: 4 });
    await qualify(invitees[4]!);
    expect(await referralSummary(inviter, refCode)).toMatchObject({ qualified: 5, extraRunsEarned: 1, progressToNext: 5 });
    for (const invitee of invitees.slice(5)) await qualify(invitee);
    expect(await referralSummary(inviter, refCode)).toMatchObject({ qualified: 10, extraRunsEarned: 1, progressToNext: 5 });
    expect(await prisma.runGrant.count({ where: { userId: inviter.id, source: 'REFERRAL' } })).toBe(1);
    // Không cấp điểm cho referral
    expect(await prisma.pointEvent.count({ where: { userId: inviter.id } })).toBe(0);
  });

  it('RUN: lượt thưởng cũ vẫn lưu nhưng tổng số lượt mới bị giới hạn ở hai', async () => {
    const { inviter, code: refCode } = await inviterWithCode();
    const at = vn('2026-12-19 10:00');
    await prisma.runGrant.createMany({
      data: [1, 2].map((batch) => ({ campaignId, userId: inviter.id, source: 'REFERRAL', batch })),
    });
    expect((await getDashboard(inviter, at)).runs).toEqual({ available: 2, used: 0, total: 2, fromReferral: 1 });
    const first = await startRun(inviter, at);
    await prisma.gameRun.update({ where: { id: first.runId }, data: { status: 'FINAL_CLAIMED' } });
    const [second, retry] = await Promise.all([startRun(inviter, at), startRun(inviter, at)]);
    expect(second).toMatchObject({ runNumber: 2 });
    expect(retry.runId).toBe(second.runId);
    await prisma.gameRun.update({ where: { id: second.runId }, data: { status: 'EXPIRED' } });
    expect(await code(startRun(inviter, at))).toBe('NO_RUN_AVAILABLE');
    const dashboard = await getDashboard(inviter, at);
    expect(dashboard.runs).toEqual({ available: 0, used: 2, total: 2, fromReferral: 1 });
    expect(dashboard.completedRuns).toHaveLength(2);
    expect(await referralSummary(inviter, refCode)).toMatchObject({ extraRunsEarned: 1, progressToNext: 5 });
    expect(await prisma.runGrant.count({ where: { userId: inviter.id, source: 'REFERRAL' } })).toBe(2);
  });

  it('Chỉ hiển thị mã và ghi nhận lời mời mới sau khi người mời xác minh email', async () => {
    const { inviter, code: refCode } = await inviterWithCode(false);
    const at = vn('2026-12-19 10:00');
    expect((await referralSummary(inviter, refCode)).code).toBeNull();
    expect((await getDashboard(inviter, at)).referral.code).toBeNull();
    const ignored = await newInvitee(refCode, at);
    expect(await prisma.referral.count({ where: { inviteeId: ignored.id } })).toBe(0);
    const verified = await markIdentityVerified(inviter.id, at, 'email_link');
    expect((await referralSummary(verified, refCode)).code).toBe(refCode);
    expect((await getDashboard(verified, at)).referral.code).toBe(refCode);
    const invited = await newInvitee(refCode, at);
    expect(await prisma.referral.findFirst({ where: { inviteeId: invited.id } })).toMatchObject({ inviterId: inviter.id });
  });

  it('REF-03: tài khoản cũ / tự giới thiệu / referral trùng → không tính', async () => {
    const { inviter, code: refCode } = await inviterWithCode();
    const at = vn('2026-12-19 10:00');
    const old = await newInvitee(refCode, at, { createdAt: new Date('2025-01-01T00:00:00Z') });
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: old.id } })).status).toBe('REJECTED');
    await recordReferralOnLogin(inviter, true, { code: refCode, at: at.getTime() }, at);
    expect(await prisma.referral.count({ where: { inviteeId: inviter.id } })).toBe(0);
    const { inviter: other, code: otherCode } = await inviterWithCode();
    const fresh = await newInvitee(refCode, at);
    await recordReferralOnLogin(fresh, true, { code: otherCode, at: at.getTime() }, at);
    const refs = await prisma.referral.findMany({ where: { inviteeId: fresh.id } });
    expect(refs).toHaveLength(1);
    expect(refs[0]!.inviterId).toBe(inviter.id);
    expect(other.id).not.toBe(inviter.id);
    // Đăng nhập lại (không phải lần đầu) không ghi nhận
    const returning = await makeUser({ createdAt: new Date(at.getTime() + 5000) });
    await recordReferralOnLogin(returning, false, { code: refCode, at: at.getTime() }, at);
    expect(await prisma.referral.count({ where: { inviteeId: returning.id } })).toBe(0);
  });

  it('REF-04: chưa xác minh hoặc chưa vượt đủ 3 màn đầu → chưa cấp lượt', async () => {
    const { code: refCode } = await inviterWithCode();
    const at = vn('2026-12-19 10:00');
    const unverified = await newInvitee(refCode, at, { verified: false });
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: unverified.id } })).status).toBe('PENDING');
    await tryQualifyReferralForInvitee(unverified.id, vn('2026-12-20 10:00'));
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: unverified.id } })).status).toBe('PENDING');
    const verified = await newInvitee(refCode, at);
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: verified.id } })).status).toBe('VERIFIED');
    await tryQualifyReferralForInvitee(verified.id, vn('2026-12-20 10:00'));
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: verified.id } })).status).toBe('VERIFIED');
  });

  it('REF-05: lần đủ điều kiện thứ 5 bị retry/đồng thời → chỉ cấp 1 lượt', async () => {
    const { inviter, code: refCode } = await inviterWithCode();
    const at = vn('2026-12-19 10:00');
    const invitees: Awaited<ReturnType<typeof makeUser>>[] = [];
    for (let i = 0; i < 5; i++) invitees.push(await newInvitee(refCode, at));
    for (const invitee of invitees.slice(0, 4)) await qualify(invitee);
    const last = invitees[4]!;
    const r = await startRun(last, vn('2026-12-20 10:00'));
    await completeLevels(last, r.runId, REFERRAL.qualifyingLevels, vn('2026-12-20 10:00'));
    await Promise.all(Array.from({ length: 8 }, () => tryQualifyReferralForInvitee(last.id, vn('2026-12-20 10:01'))));
    await Promise.all(Array.from({ length: 5 }, () => withTx((tx) => grantExtraRuns(tx, campaignId, inviter.id))));
    expect(await prisma.runGrant.count({ where: { userId: inviter.id, source: 'REFERRAL' } })).toBe(1);
  });

  it('REF-06: referral nhiều tầng chỉ ghi nhận người mời trực tiếp', async () => {
    const { inviter: a, code: codeA } = await inviterWithCode();
    const at = vn('2026-12-19 10:00');
    const b = await newInvitee(codeA, at);
    const c = await getCampaign();
    const pb = await ensureParticipant(c, b, vn('2026-12-19 11:00'));
    const cUser = await newInvitee(pb.referralCode, vn('2026-12-19 12:00'));
    await qualify(cUser);
    const refC = await prisma.referral.findFirstOrThrow({ where: { inviteeId: cUser.id } });
    expect(refC.inviterId).toBe(b.id);
    expect(refC.status).toBe('QUALIFIED');
    expect(await prisma.referral.count({ where: { inviterId: a.id, status: 'QUALIFIED' } })).toBe(0);
  });

  it('REF-V4-01: người được mời mới xong 2/3 màn đầu → CHƯA tính; xong đủ 3 màn → tính', async () => {
    const { code: refCode } = await inviterWithCode();
    const invitee = await newInvitee(refCode, vn('2026-12-19 10:00'));
    const now = vn('2026-12-20 10:00');
    const r = await startRun(invitee, now);
    await completeChallenges(invitee, r.runId, 2, now);
    await tryQualifyReferralForInvitee(invitee.id, now);
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: invitee.id } })).status).toBe('VERIFIED');
    await completeChallenges(invitee, r.runId, 3, now);
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: invitee.id } })).status).toBe('QUALIFIED');
  });

  it('REF-V2-02: email người được mời chưa xác minh → PENDING, không tính', async () => {
    const { code: refCode } = await inviterWithCode();
    const at = vn('2026-12-19 10:00');
    const u = await makeUser({ emailVerified: false, createdAt: new Date(at.getTime() + 60_000) });
    await recordReferralOnLogin(u, true, { code: refCode, at: at.getTime() }, new Date(at.getTime() + 120_000));
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: u.id } })).status).toBe('PENDING');
    await tryQualifyReferralForInvitee(u.id, vn('2026-12-20 10:00'));
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: u.id } })).status).toBe('PENDING');
  });

  it('ANTI-FRAUD: chung IP KHÔNG tự động bị đánh dấu; cùng thiết bị với người mời → REVIEW + hàng đợi rà soát', async () => {
    const { inviter, code: refCode } = await inviterWithCode();
    await prisma.session.create({ data: { id: 'inv-s', userId: inviter.id, expiresAt: vn('2027-01-01 00:00'), ipHash: 'IP1', uaHash: 'UA1', deviceHash: 'DEV-A' } });
    const at = vn('2026-12-19 10:00');
    const sameIp = await newInvitee(refCode, at);
    await prisma.session.create({ data: { id: 's1', userId: sameIp.id, expiresAt: vn('2027-01-01 00:00'), ipHash: 'IP1', uaHash: 'UA1', deviceHash: 'DEV-B' } });
    await qualify(sameIp);
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: sameIp.id } })).status).toBe('QUALIFIED');
    const sameDevice = await newInvitee(refCode, at);
    await prisma.session.create({ data: { id: 's2', userId: sameDevice.id, expiresAt: vn('2027-01-01 00:00'), ipHash: 'IP9', uaHash: 'UA9', deviceHash: 'DEV-A' } });
    await qualify(sameDevice);
    const ref = await prisma.referral.findFirstOrThrow({ where: { inviteeId: sameDevice.id } });
    expect(ref.status).toBe('REVIEW');
    expect(ref.reviewReason).toBe('SAME_DEVICE_AS_INVITER');
    expect(await prisma.fraudReview.count({ where: { userId: inviter.id, state: 'OPEN' } })).toBe(1);
    expect(await prisma.riskSignal.count({ where: { userId: inviter.id, kind: 'REFERRAL_SAME_DEVICE' } })).toBe(1);
    // Một tín hiệu đơn lẻ KHÔNG chuyển tài khoản sang REVIEW
    expect((await prisma.campaignUser.findFirstOrThrow({ where: { userId: inviter.id } })).status).toBe('ACTIVE');
  });

  it('ANTI-FRAUD: người mời đang bị rà soát → referral mới vào REVIEW (không cấp lượt cho tới khi xác minh)', async () => {
    const { inviter, code: refCode } = await inviterWithCode();
    await prisma.campaignUser.updateMany({ where: { userId: inviter.id }, data: { status: 'REVIEW' } });
    const invitee = await newInvitee(refCode, vn('2026-12-19 10:00'));
    await qualify(invitee);
    const ref = await prisma.referral.findFirstOrThrow({ where: { inviteeId: invitee.id } });
    expect(ref.status).toBe('REVIEW');
    expect(ref.reviewReason).toBe('INVITER_UNDER_REVIEW');
  });

  it('ANTI-FRAUD: cụm tài khoản được mời dùng chung một thiết bị → REVIEW', async () => {
    const { code: refCode } = await inviterWithCode();
    const at = vn('2026-12-19 10:00');
    const list = [] as Awaited<ReturnType<typeof makeUser>>[];
    for (let i = 0; i < 3; i++) {
      const u = await newInvitee(refCode, at);
      await prisma.session.create({ data: { id: `c${i}`, userId: u.id, expiresAt: vn('2027-01-01 00:00'), deviceHash: 'FARM-1' } });
      list.push(u);
    }
    for (const u of list) await qualify(u);
    const statuses = (await prisma.referral.findMany({ where: { inviteeId: { in: list.map((u) => u.id) } }, orderBy: { createdAt: 'asc' } })).map((r) => r.status);
    expect(statuses.filter((s) => s === 'REVIEW').length).toBeGreaterThanOrEqual(1);
    expect(statuses[2]).toBe('REVIEW');
  });

  it('ANTI-FRAUD: tài khoản đang rà soát → quà mốc bị tạm giữ (REVIEW), kho quà cuối chưa mở; tỷ lệ quà không đổi', async () => {
    const u = await makeUser();
    const c = await getCampaign();
    await ensureParticipant(c, u, NOW);
    await prisma.campaignUser.updateMany({ where: { userId: u.id }, data: { status: 'REVIEW' } });
    const r = await startRun(u, NOW);
    await completeLevels(u, r.runId, 8, NOW);
    const ms = await prisma.rewardGrant.findMany({ where: { userId: u.id, sourceType: 'MILESTONE' } });
    expect(ms).toHaveLength(4);
    expect(ms.every((g) => g.status === 'REVIEW')).toBe(true);
    expect(await code(claimFinal(u, r.runId, NOW))).toBe('REVIEW_REQUIRED');
    const info = await treasureInfo(u, r.runId, NOW);
    expect(info.underReview).toBe(true);
    const fresh = await makeUser();
    const freshRun = await makeEligibleRunFixture(campaignId, fresh.id);
    const freshInfo = await treasureInfo(fresh, freshRun, NOW);
    expect(info.prizes.map((p) => p.baseProbability)).toEqual(freshInfo.prizes.map((p) => p.baseProbability));
  });
});

describe('Audit log', () => {
  it('append-only: không thể sửa/xóa', async () => {
    await prisma.auditLog.create({ data: { actorType: 'SYSTEM', action: 'TEST' } });
    await expect(prisma.auditLog.updateMany({ data: { action: 'HACK' } })).rejects.toThrow();
    await expect(prisma.auditLog.deleteMany({})).rejects.toThrow();
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { importUniqueCodes, listCodeRewards, setSharedCode } from '@/lib/admin/reward-codes';
import type { AdminActor, AdminRole } from '@/lib/admin/rbac';
import { claimFinal, listRewards, requestRedemption, treasureInfo } from '@/lib/services/rewards';
import { startRun } from '@/lib/services/runs';
import { completeChallenges, makeEligibleRunFixture, makeUser, resetDb, setupCampaign, vn } from './helpers';

/**
 * Mã voucher v3 (17/12/2026):
 * - giảm ≤50% → MÃ CHUNG cho từng quà; giảm ≥60% → MÃ RIÊNG mỗi lượt trúng (không chia sẻ/dùng lại);
 * - mã chỉ hiện với chủ quà đã xác minh tài khoản; giá trị mã không vào audit;
 * - không hiển thị số lượng quà cho người chơi.
 */
const NOW = vn('2026-12-25 12:00');
let campaignId = '';

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'OK';
  } catch (e) {
    return (e as { code?: string }).code ?? String(e);
  }
};

async function makeAdmin(role: AdminRole): Promise<AdminActor> {
  const a = await prisma.adminUser.create({ data: { username: `${role.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}`, passwordHash: 'x', role } });
  return { id: a.id, username: a.username, role };
}

/** r1=70 → VPS_88 (mã riêng); r1=520,r2=0 → VPS_50_3M (mã chung) */
const pickVps88 = () => 70;
const pickCommon = (m: number) => (m === 10_000 ? 520 : 0);

beforeEach(async () => {
  await resetDb();
  campaignId = await setupCampaign();
});

describe('Mã chung (giảm ≤50%)', () => {
  it('Admin đặt mã chung → mọi người trúng quà đó thấy cùng mã; chỉ khi đã xác minh tài khoản', async () => {
    const op = await makeAdmin('OPERATOR');
    await setSharedCode(op, 'VPS_50_3M', 'NOEL50VPS3M', 'mã do phòng KD cấp');
    const a = await makeUser();
    const b = await makeUser();
    const ra = await claimFinal(a, await makeEligibleRunFixture(campaignId, a.id), NOW, pickCommon);
    const rb = await claimFinal(b, await makeEligibleRunFixture(campaignId, b.id), NOW, pickCommon);
    expect(ra.reward).toMatchObject({ code: 'VPS_50_3M', codeMode: 'SHARED', codeStatus: 'READY', voucherCode: 'NOEL50VPS3M' });
    expect(rb.reward.voucherCode).toBe('NOEL50VPS3M');

    // Thay mã → người chơi thấy mã mới
    await setSharedCode(op, 'VPS_50_3M', 'NOEL50VPS3M-B', 'đổi mã');
    expect((await listRewards(a, NOW))[0]!.voucherCode).toBe('NOEL50VPS3M-B');
    expect(await prisma.rewardCode.count({ where: { rewardCode: 'VPS_50_3M' } })).toBe(1);
    // Giá trị mã không nằm trong audit
    const audits = await prisma.auditLog.findMany({ where: { action: 'REWARD_SHARED_CODE_SET' } });
    expect(audits).toHaveLength(2);
    expect(JSON.stringify(audits.map((x) => [x.afterJson, x.reason]))).not.toContain('NOEL50');
  });

  it('Quà mốc dùng mã chung; tài khoản chưa xác minh → mã bị ẩn (LOCKED)', async () => {
    const op = await makeAdmin('OWNER');
    await setSharedCode(op, 'MILESTONE_VPS_20', 'MOC30-VPS20', 'mã mốc 30');
    const u = await makeUser({ emailVerified: false });
    const r = await startRun(u, NOW);
    await completeChallenges(u, r.runId, 1, NOW); // màn 1 = 30 điểm
    const [m] = await listRewards(u, NOW);
    expect(m).toMatchObject({ code: 'MILESTONE_VPS_20', codeStatus: 'LOCKED', voucherCode: null });
    const verified = await prisma.user.update({ where: { id: u.id }, data: { emailVerifiedAt: new Date() } });
    expect((await listRewards(verified, NOW))[0]).toMatchObject({ codeStatus: 'READY', voucherCode: 'MOC30-VPS20' });
  });

  it('Chưa nạp mã chung → PENDING; quà dùng mã không qua hàng đợi đổi quà', async () => {
    const u = await makeUser();
    const r = await claimFinal(u, await makeEligibleRunFixture(campaignId, u.id), NOW, pickCommon);
    expect(r.reward).toMatchObject({ codeStatus: 'PENDING', voucherCode: null });
    expect(await code(requestRedemption(u, r.reward.id, {}, NOW))).toBe('REWARD_NOT_REDEEMABLE');
  });

  it('Kiểm tra quyền & dữ liệu: Analyst không sửa được; mã sai định dạng; quà không dùng mã', async () => {
    const analyst = await makeAdmin('ANALYST');
    const op = await makeAdmin('OPERATOR');
    expect(await code(setSharedCode(analyst, 'VPS_50_3M', 'ABC123', 'thử nghiệm'))).toBe('FORBIDDEN');
    expect(await code(setSharedCode(op, 'VPS_50_3M', 'có dấu cách', 'thử nghiệm'))).toBe('VALIDATION_FAILED');
    expect(await code(setSharedCode(op, 'VPS_50_3M', 'ABC123', ''))).toBe('VALIDATION_FAILED');
    expect(await code(setSharedCode(op, 'FREE_VPS_GOLD', 'ABC123', 'thử nghiệm'))).toBe('NOT_FOUND');
    expect(await code(setSharedCode(op, 'VPS_88', 'ABC123', 'thử nghiệm'))).toBe('VALIDATION_FAILED'); // quà mã riêng
    await setSharedCode(op, 'VPS_50_3M', 'ABC123', 'lô mã ok');
    const rows = await listCodeRewards(analyst);
    expect(rows.find((x) => x.rewardCode === 'VPS_50_3M')?.sharedCode).toBe('AB…'); // Analyst chỉ thấy dạng che
  });
});

describe('Mã riêng (giảm ≥60%)', () => {
  it('Mỗi lượt trúng nhận một mã KHÁC NHAU từ kho; không ai nhận trùng', async () => {
    const op = await makeAdmin('OPERATOR');
    const res = await importUniqueCodes(op, 'VPS_88', 'V88-AAA\nV88-BBB\nV88-AAA', 'lô mã 1');
    expect(res).toEqual({ added: 2, duplicates: 0, backfilled: 0 });
    const users = await Promise.all([makeUser(), makeUser()]);
    const runs = await Promise.all(users.map((u) => makeEligibleRunFixture(campaignId, u.id)));
    const out = await Promise.all(users.map((u, i) => claimFinal(u, runs[i]!, NOW, pickVps88)));
    expect(out.map((o) => o.reward.code)).toEqual(['VPS_88', 'VPS_88']);
    const codes = out.map((o) => o.reward.voucherCode);
    expect(new Set(codes).size).toBe(2);
    expect(codes.sort()).toEqual(['V88-AAA', 'V88-BBB']);
    expect(out.every((o) => o.reward.codeMode === 'UNIQUE' && o.reward.codeStatus === 'READY')).toBe(true);
    // Gọi lại → vẫn đúng mã cũ (không lấy thêm mã)
    const again = await claimFinal(users[0]!, runs[0]!, NOW, pickVps88);
    expect(again.reward.voucherCode).toBe(out[0]!.reward.voucherCode);
    expect(await prisma.rewardCode.count({ where: { assignedGrantId: { not: null } } })).toBe(2);
  });

  it('Kho mã hết → quà vẫn trao, trạng thái "đang chuẩn bị mã"; nạp thêm mã → tự gán bù theo thứ tự trúng', async () => {
    const op = await makeAdmin('OPERATOR');
    const u1 = await makeUser();
    const u2 = await makeUser();
    const r1 = await claimFinal(u1, await makeEligibleRunFixture(campaignId, u1.id), NOW, pickVps88);
    const r2 = await claimFinal(u2, await makeEligibleRunFixture(campaignId, u2.id), NOW, pickVps88);
    expect(r1.reward).toMatchObject({ code: 'VPS_88', codeStatus: 'PENDING', voucherCode: null });
    expect((await listCodeRewards(op)).find((x) => x.rewardCode === 'VPS_88')?.pool).toEqual({ total: 0, assigned: 0, free: 0, waiting: 2 });

    const imp = await importUniqueCodes(op, 'VPS_88', 'LATE-1', 'bổ sung');
    expect(imp).toEqual({ added: 1, duplicates: 0, backfilled: 1 });
    expect((await listRewards(u1, NOW))[0]?.voucherCode).toBe('LATE-1'); // người trúng trước được gán trước
    expect((await listRewards(u2, NOW))[0]?.codeStatus).toBe('PENDING');
    const imp2 = await importUniqueCodes(op, 'VPS_88', 'LATE-1, LATE-2', 'bổ sung 2');
    expect(imp2).toEqual({ added: 1, duplicates: 1, backfilled: 1 });
    expect((await listRewards(u2, NOW))[0]?.voucherCode).toBe('LATE-2');
    expect(r2.reward.id).not.toBe(r1.reward.id);
    // Audit không chứa giá trị mã
    const audits = await prisma.auditLog.findMany({ where: { action: { in: ['REWARD_UNIQUE_CODES_IMPORTED', 'FINAL_REWARD_GRANTED'] } } });
    expect(JSON.stringify(audits.map((x) => x.afterJson))).not.toContain('LATE-');
  });

  it('DB: một mã riêng không thể gán cho hai quà; mã chung không thể gán cho quà nào', async () => {
    const op = await makeAdmin('OPERATOR');
    await importUniqueCodes(op, 'VPS_70_1M', 'V70-ONE', 'lô mã');
    const u = await makeUser();
    const r = await claimFinal(u, await makeEligibleRunFixture(campaignId, u.id), NOW, () => 120);
    expect(r.reward).toMatchObject({ code: 'VPS_70_1M', voucherCode: 'V70-ONE' });
    const row = await prisma.rewardCode.findFirstOrThrow({ where: { code: 'V70-ONE' } });
    await expect(prisma.rewardCode.create({ data: { campaignId, rewardCode: 'VPS_70_1M', mode: 'UNIQUE', code: 'V70-TWO', assignedGrantId: row.assignedGrantId, createdBy: 't' } })).rejects.toThrow();
    await expect(prisma.rewardCode.create({ data: { campaignId, rewardCode: 'VPS_50_3M', mode: 'SHARED', code: 'SH-1', assignedGrantId: r.reward.id, createdBy: 't' } })).rejects.toThrow();
    await setSharedCode(op, 'VPS_50_3M', 'SH-OK', 'lô mã ok');
    await expect(prisma.$executeRaw`INSERT INTO reward_codes (id, campaign_id, reward_code, mode, code, created_by) VALUES (gen_random_uuid(), ${campaignId}::uuid, 'VPS_50_3M', 'SHARED', 'SH-2', 't')`).rejects.toThrow();
  });

  it('Mã riêng bị ẩn với người chưa xác minh dù đã được gán', async () => {
    const op = await makeAdmin('OPERATOR');
    await importUniqueCodes(op, 'CLOUD_60_1M', 'C60-X', 'lô mã');
    const u = await makeUser();
    const r = await claimFinal(u, await makeEligibleRunFixture(campaignId, u.id), NOW, () => 320);
    expect(r.reward.voucherCode).toBe('C60-X');
    const unverified = await prisma.user.update({ where: { id: u.id }, data: { emailVerifiedAt: null } });
    expect((await listRewards(unverified, NOW))[0]).toMatchObject({ codeStatus: 'LOCKED', voucherCode: null });
  });

  it('Nạp mã: chỉ OWNER/OPERATOR; từ chối mã sai định dạng và quà mã chung', async () => {
    const analyst = await makeAdmin('ANALYST');
    const op = await makeAdmin('OPERATOR');
    expect(await code(importUniqueCodes(analyst, 'VPS_88', 'A-1', 'x x x'))).toBe('FORBIDDEN');
    expect(await code(importUniqueCodes(op, 'VPS_88', 'OK-1\nkhông hợp lệ!', 'lô mã'))).toBe('VALIDATION_FAILED');
    expect(await code(importUniqueCodes(op, 'VPS_50_3M', 'OK-1', 'lô mã'))).toBe('VALIDATION_FAILED');
    expect(await code(importUniqueCodes(op, 'VPS_88', '   ', 'lô mã'))).toBe('VALIDATION_FAILED');
    expect(await prisma.rewardCode.count()).toBe(0);
  });
});

describe('Không hiển thị số lượng quà cho người chơi', () => {
  it('Bảng quà trong kho báu không có số lượng/tồn kho', async () => {
    const u = await makeUser();
    const runId = await makeEligibleRunFixture(campaignId, u.id);
    const info = await treasureInfo(u, runId, NOW);
    expect(JSON.stringify(info)).not.toMatch(/quantity|remaining|"initial/i);
    expect(info.prizes.find((p) => p.code === 'VPS_88')).toMatchObject({ limited: true, soldOut: false });
    expect(info.prizes.find((p) => p.code === 'VPS_50_3M')).toMatchObject({ limited: false, soldOut: false });
  });
});

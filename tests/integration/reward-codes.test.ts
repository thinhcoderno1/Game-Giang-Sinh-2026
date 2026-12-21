import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { importUniqueCodes, listCodeRewards, setSharedCode } from '@/lib/admin/reward-codes';
import type { AdminActor, AdminRole } from '@/lib/admin/rbac';
import { claimFinal, listRewards, requestRedemption, treasureInfo } from '@/lib/services/rewards';
import { emailRewardVoucher } from '@/lib/services/reward-email';
import { startRun } from '@/lib/services/runs';
import { getEnv } from '@/lib/env';
import { completeChallenges, makeEligibleRunFixture, makeUser, resetDb, setupCampaign, vn } from './helpers';

/**
 * Mã voucher v3 (17/12/2026):
 * - giảm ≤50% → MÃ CHUNG cho từng quà; giảm ≥60% → MÃ RIÊNG mỗi lượt trúng (không chia sẻ/dùng lại);
 * - chỉ gửi mã qua email khi chủ quà đã xác minh chủ động nhận; giá trị mã không vào audit;
 * - không hiển thị số lượng quà cho người chơi.
 */
const NOW = vn('2026-12-25 12:00');
const VOUCHER_DEADLINE = vn('2026-12-26 00:00');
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
  it('Mọi người trúng cùng quà nhận cùng mã qua email, chỉ sau thao tác nhận quà', async () => {
    const op = await makeAdmin('OPERATOR');
    await setSharedCode(op, 'VPS_50_3M', 'NOEL50VPS3M', 'mã do phòng KD cấp');
    const a = await makeUser();
    const b = await makeUser();
    const ra = await claimFinal(a, await makeEligibleRunFixture(campaignId, a.id), NOW, pickCommon);
    const rb = await claimFinal(b, await makeEligibleRunFixture(campaignId, b.id), NOW, pickCommon);
    expect(ra.reward).toMatchObject({ code: 'VPS_50_3M', voucherDelivery: 'READY' });
    expect(rb.reward.voucherDelivery).toBe('READY');
    expect(ra.reward).not.toHaveProperty('codeMode');
    expect(ra.reward).not.toHaveProperty('voucherCode');
    expect(JSON.stringify(await listRewards(a, NOW))).not.toContain('NOEL50VPS3M');
    expect(await prisma.devMail.count()).toBe(0);
    expect(await code(emailRewardVoucher(b, ra.reward.id, NOW))).toBe('NOT_FOUND');

    await Promise.all([emailRewardVoucher(a, ra.reward.id, NOW), emailRewardVoucher(b, rb.reward.id, NOW)]);
    const mails = await prisma.devMail.findMany();
    expect(mails.map(({ to }) => to).sort()).toEqual([a.email, b.email].sort());
    for (const { text } of mails) {
      expect(text).toContain('Mã voucher: NOEL50VPS3M');
      expect(text).not.toContain('Quảng cáo / Spam / Thư rác');
      expect(text).not.toMatch(/mã (chung|riêng)/i);
    }
    expect((await listRewards(a, NOW))[0]).toMatchObject({ voucherDelivery: 'SENT', status: 'AVAILABLE' });

    await setSharedCode(op, 'VPS_50_3M', 'NOEL50VPS3M-B', 'đổi mã');
    await emailRewardVoucher(a, ra.reward.id, NOW);
    expect(await prisma.devMail.count()).toBe(2);
    const c = await makeUser();
    const rc = await claimFinal(c, await makeEligibleRunFixture(campaignId, c.id), NOW, pickCommon);
    await emailRewardVoucher(c, rc.reward.id, NOW);
    expect((await prisma.devMail.findFirstOrThrow({ where: { to: c.email! } })).text).toContain('NOEL50VPS3M-B');
    expect(await prisma.rewardCode.count({ where: { rewardCode: 'VPS_50_3M' } })).toBe(1);
    // Giá trị mã không nằm trong audit
    const audits = await prisma.auditLog.findMany({ where: { action: 'REWARD_SHARED_CODE_SET' } });
    expect(audits).toHaveLength(2);
    expect(JSON.stringify(audits.map((x) => [x.afterJson, x.reason]))).not.toContain('NOEL50');
  });

  it('Quà mốc chỉ được gửi sau khi xác minh email đăng ký', async () => {
    const op = await makeAdmin('OWNER');
    await setSharedCode(op, 'MILESTONE_VPS_20', 'MOC30-VPS20', 'mã mốc 30');
    const u = await makeUser({ emailVerified: false });
    const r = await startRun(u, NOW);
    await completeChallenges(u, r.runId, 1, NOW); // màn 1 = 30 điểm
    const [m] = await listRewards(u, NOW);
    expect(m).toMatchObject({ code: 'MILESTONE_VPS_20', voucherDelivery: 'READY', expiresAt: VOUCHER_DEADLINE.toISOString() });
    expect(await code(emailRewardVoucher(u, m!.id, NOW))).toBe('EMAIL_NOT_VERIFIED');
    expect(await prisma.devMail.count()).toBe(0);
    const verified = await prisma.user.update({ where: { id: u.id }, data: { emailVerifiedAt: new Date() } });
    await emailRewardVoucher(verified, m!.id, new Date(VOUCHER_DEADLINE.getTime() - 1));
    const mail = await prisma.devMail.findFirstOrThrow();
    expect(mail.text).toContain('MOC30-VPS20');
    expect(mail.text).toContain('Mã có hiệu lực đến hết ngày 25/12/2026 (giờ Việt Nam).');
  });

  it('Chưa nạp mã chung → PENDING; quà dùng mã không qua hàng đợi đổi quà', async () => {
    const u = await makeUser();
    const r = await claimFinal(u, await makeEligibleRunFixture(campaignId, u.id), NOW, pickCommon);
    expect(r.reward).toMatchObject({ voucherDelivery: 'PENDING' });
    expect(await code(emailRewardVoucher(u, r.reward.id, NOW))).toBe('REWARD_NOT_REDEEMABLE');
    expect(await code(requestRedemption(u, r.reward.id, {}, NOW))).toBe('REWARD_NOT_REDEEMABLE');
  });

  it('Kiểm tra quyền & dữ liệu: Analyst không sửa được; mã sai định dạng; quà không dùng mã', async () => {
    const analyst = await makeAdmin('ANALYST');
    const op = await makeAdmin('OPERATOR');
    expect(await code(setSharedCode(analyst, 'VPS_50_3M', 'ABC123', 'thử nghiệm'))).toBe('FORBIDDEN');
    expect(await code(setSharedCode(op, 'VPS_50_3M', 'có dấu cách', 'thử nghiệm'))).toBe('VALIDATION_FAILED');
    expect(await code(setSharedCode(op, 'VPS_50_3M', 'ABC123', ''))).toBe('VALIDATION_FAILED');
    expect(await code(setSharedCode(op, 'FINAL_ACCESS', 'ABC123', 'thử nghiệm'))).toBe('NOT_FOUND');
    expect(await code(setSharedCode(op, 'FREE_VPS_GOLD', 'ABC123', 'thử nghiệm'))).toBe('VALIDATION_FAILED');
    expect(await code(setSharedCode(op, 'VPS_88', 'ABC123', 'thử nghiệm'))).toBe('VALIDATION_FAILED'); // quà mã riêng
    await setSharedCode(op, 'VPS_50_3M', 'ABC123', 'lô mã ok');
    expect(await code(importUniqueCodes(op, 'VPS_88', 'abc123', 'lô khác'))).toBe('CONFLICT');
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
    const stored = await prisma.rewardGrant.findMany({ where: { id: { in: out.map((o) => o.reward.id) } } });
    const codes = stored.map((g) => g.voucherCode);
    expect(new Set(codes).size).toBe(2);
    expect(codes.sort()).toEqual(['V88-AAA', 'V88-BBB']);
    expect(out.every((o) => o.reward.voucherDelivery === 'READY')).toBe(true);
    expect(JSON.stringify(out)).not.toMatch(/V88-AAA|V88-BBB|codeMode|voucherCode/);
    // Gọi lại → vẫn đúng mã cũ (không lấy thêm mã)
    const again = await claimFinal(users[0]!, runs[0]!, NOW, pickVps88);
    expect(again.reward.id).toBe(out[0]!.reward.id);
    expect(await prisma.rewardCode.count({ where: { assignedGrantId: { not: null } } })).toBe(2);
    await Promise.all(users.map((u, i) => emailRewardVoucher(u, out[i]!.reward.id, NOW)));
    for (const u of users) {
      const mail = await prisma.devMail.findFirstOrThrow({ where: { to: u.email! } });
      const ownCode = stored.find((g) => g.userId === u.id)!.voucherCode;
      expect(mail.text).toContain(`Mã voucher: ${ownCode}`);
    }
  });

  it('Kho mã hết → quà vẫn trao, trạng thái "đang chuẩn bị mã"; nạp thêm mã → tự gán bù theo thứ tự trúng', async () => {
    const op = await makeAdmin('OPERATOR');
    const u1 = await makeUser();
    const u2 = await makeUser();
    const r1 = await claimFinal(u1, await makeEligibleRunFixture(campaignId, u1.id), NOW, pickVps88);
    const r2 = await claimFinal(u2, await makeEligibleRunFixture(campaignId, u2.id), NOW, pickVps88);
    expect(r1.reward).toMatchObject({ code: 'VPS_88', voucherDelivery: 'PENDING' });
    expect((await listCodeRewards(op)).find((x) => x.rewardCode === 'VPS_88')?.pool).toEqual({ total: 0, assigned: 0, free: 0, waiting: 2 });

    const imp = await importUniqueCodes(op, 'VPS_88', 'LATE-1', 'bổ sung');
    expect(imp).toEqual({ added: 1, duplicates: 0, backfilled: 1 });
    expect((await prisma.rewardGrant.findUniqueOrThrow({ where: { id: r1.reward.id } })).voucherCode).toBe('LATE-1');
    expect((await listRewards(u2, NOW))[0]?.voucherDelivery).toBe('PENDING');
    const imp2 = await importUniqueCodes(op, 'VPS_88', 'LATE-1, LATE-2', 'bổ sung 2');
    expect(imp2).toEqual({ added: 1, duplicates: 1, backfilled: 1 });
    expect((await prisma.rewardGrant.findUniqueOrThrow({ where: { id: r2.reward.id } })).voucherCode).toBe('LATE-2');
    expect(await prisma.devMail.count()).toBe(0);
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
    expect(r.reward).toMatchObject({ code: 'VPS_70_1M', voucherDelivery: 'READY' });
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
    expect(r.reward.voucherDelivery).toBe('READY');
    const unverified = await prisma.user.update({ where: { id: u.id }, data: { emailVerifiedAt: null } });
    expect(JSON.stringify(await listRewards(unverified, NOW))).not.toContain('C60-X');
    expect(await code(emailRewardVoucher(unverified, r.reward.id, NOW))).toBe('EMAIL_NOT_VERIFIED');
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

describe('Dữ liệu kho quà cuối dành cho người chơi', () => {
  it('Chỉ trả tiến độ và trạng thái mở kho', async () => {
    const u = await makeUser();
    const runId = await makeEligibleRunFixture(campaignId, u.id);
    const info = await treasureInfo(u, runId, NOW);
    expect(info).toEqual({ eligible: true, claimed: null, score: 240, challengesCompleted: 8, underReview: false });
  });
});

describe('Gửi voucher khi người chơi nhận quà', () => {
  it.each([
    { rewardCode: 'CLOUD_60_1M', draw: 320, label: 'Xem các gói Cloud Server', url: 'https://interdata.vn/cloud-server/', otherUrl: 'https://interdata.vn/thue-vps/' },
    { rewardCode: 'VPS_88', draw: 70, label: 'Xem các gói VPS', url: 'https://interdata.vn/thue-vps/', otherUrl: 'https://interdata.vn/cloud-server/' },
  ])('Email của $rewardCode có nút xem đúng gói dịch vụ', async ({ rewardCode, draw, label, url, otherUrl }) => {
    const operator = await makeAdmin('OPERATOR');
    await importUniqueCodes(operator, rewardCode, 'NOEL26-DEMO88', 'Nhập voucher thử');
    const user = await makeUser();
    const { reward } = await claimFinal(user, await makeEligibleRunFixture(campaignId, user.id), NOW, () => draw);
    expect(reward.code).toBe(rewardCode);
    await emailRewardVoucher(user, reward.id, NOW, async ({ html, text }) => {
      const service = rewardCode === 'VPS_88' ? 'VPS' : 'Cloud Server';
      const conditions = [
        ...(rewardCode === 'CLOUD_60_1M' ? [
          'Áp dụng mã voucher để được giảm 60%.',
          'Vui lòng liên hệ Phòng Kinh doanh để nhận thêm 1 tháng sử dụng.',
        ] : []),
        `Áp dụng cho các dịch vụ ${service} phổ thông nguyên giá.`,
        'Áp dụng chu kỳ từ 1 năm.',
        'Không cộng dồn / áp dụng chung với các ưu đãi khác.',
        'Mỗi đơn hàng dùng tối đa một quyền lợi sự kiện.',
      ];
      expect(Array.from(html.matchAll(/<li[^>]*>([^<]+)<\/li>/g), ([, condition]) => condition)).toEqual(conditions);
      expect(text).toContain(conditions.map((condition) => `- ${condition}`).join('\n'));
      expect(html).toContain(`href="${url}"`);
      expect(html).toContain(`>${label}</a>`);
      expect(html).not.toContain('Xem Kho quà của tôi');
      const messengerUrl = 'https://m.me/interdata.com.vn';
      if (rewardCode === 'CLOUD_60_1M') {
        expect(html.match(/<a href="([^"]+)"[^>]*>LIÊN HỆ INTERDATA<\/a>/)?.[1]).toBe(messengerUrl);
        expect(html.indexOf(`href="${url}"`)).toBeLessThan(html.indexOf(`href="${messengerUrl}"`));
        expect(text).toContain(`LIÊN HỆ INTERDATA: ${messengerUrl}`);
      } else {
        expect(html).not.toContain(messengerUrl);
        expect(text).not.toContain(messengerUrl);
      }
      const rewardsUrl = new URL('/rewards', getEnv().APP_BASE_URL).href;
      expect(html).not.toContain(rewardsUrl);
      expect(text).not.toContain(rewardsUrl);
      expect(html).not.toContain('Quảng cáo / Spam / Thư rác');
      expect(text).toContain(`${label}: ${url}`);
      expect(html).not.toContain(otherUrl);
      expect(text).not.toContain(otherUrl);
    });
  });

  it('Quà FREE nhận qua email đăng ký, mỗi lượt thắng nhận mã khác nhau', async () => {
    const operator = await makeAdmin('OPERATOR');
    await importUniqueCodes(operator, 'FREE_VPS_GOLD', 'FREE-GOLD-X\nFREE-GOLD-Y', 'Nhập lô mã FREE');
    const users = await Promise.all([makeUser(), makeUser()]);
    const results = await Promise.all(users.map(async (user) => claimFinal(user, await makeEligibleRunFixture(campaignId, user.id), NOW, () => 50)));
    for (const { reward } of results) {
      expect(reward).toMatchObject({ code: 'FREE_VPS_GOLD', voucherDelivery: 'READY', needsPortal: false });
      expect(reward).not.toHaveProperty('voucherCode');
    }
    expect(await prisma.devMail.count()).toBe(0);
    await Promise.all(users.map((user, index) => emailRewardVoucher(user, results[index]!.reward.id, NOW)));
    const emails = await prisma.devMail.findMany();
    expect(emails).toHaveLength(2);
    expect(new Set(emails.map(({ to }) => to))).toEqual(new Set(users.map(({ email }) => email)));
    expect(emails.map(({ text }) => text.match(/Mã voucher: (FREE-GOLD-[XY])/)?.[1]).sort()).toEqual(['FREE-GOLD-X', 'FREE-GOLD-Y']);
  });

  it('Gửi lỗi vẫn giữ quà; bấm nhiều lần cùng lúc hoặc thử lại sau khi gửi chỉ phát một thư', async () => {
    const operator = await makeAdmin('OPERATOR');
    await setSharedCode(operator, 'VPS_50_3M', 'RETRY-50', 'Nhập voucher thử');
    const user = await makeUser();
    const { reward } = await claimFinal(user, await makeEligibleRunFixture(campaignId, user.id), NOW, pickCommon);
    await expect(emailRewardVoucher(user, reward.id, NOW, async () => { throw new Error('SMTP unavailable'); })).rejects.toMatchObject({ code: 'INTEGRATION_UNAVAILABLE' });
    expect((await listRewards(user, NOW))[0]).toMatchObject({ voucherDelivery: 'READY', status: 'AVAILABLE' });
    expect(await prisma.devMail.count()).toBe(0);

    const attempts = await Promise.allSettled(Array.from({ length: 8 }, () => emailRewardVoucher(user, reward.id, NOW)));
    expect(attempts.some((attempt) => attempt.status === 'fulfilled')).toBe(true);
    const first = await prisma.rewardGrant.findUniqueOrThrow({ where: { id: reward.id } });
    expect(first.voucherEmailSentAt).toBeInstanceOf(Date);
    expect(first.voucherEmailStartedAt).toBeNull();
    expect(await emailRewardVoucher(user, reward.id, NOW)).toEqual({ sentAt: first.voucherEmailSentAt!.toISOString() });
    expect(await prisma.devMail.count()).toBe(1);
    expect(await prisma.auditLog.count({ where: { action: 'REWARD_VOUCHER_EMAILED' } })).toBe(1);
  });

  it('Không gửi voucher khi đã hết hạn, quà đang rà soát hoặc tài khoản không có email đăng ký', async () => {
    const operator = await makeAdmin('OPERATOR');
    await setSharedCode(operator, 'VPS_50_3M', 'CHECK-50', 'Nhập voucher thử');
    const user = await makeUser();
    const { reward } = await claimFinal(user, await makeEligibleRunFixture(campaignId, user.id), NOW, pickCommon);
    expect(reward.expiresAt).toBe(VOUCHER_DEADLINE.toISOString());
    expect((await listRewards(user, VOUCHER_DEADLINE))[0]).toMatchObject({ status: 'EXPIRED', voucherDelivery: null });
    expect(await code(emailRewardVoucher(user, reward.id, VOUCHER_DEADLINE))).toBe('REWARD_EXPIRED');
    await prisma.rewardGrant.update({ where: { id: reward.id }, data: { status: 'REVIEW' } });
    expect(await code(emailRewardVoucher(user, reward.id, NOW))).toBe('REVIEW_REQUIRED');
    await prisma.rewardGrant.update({ where: { id: reward.id }, data: { status: 'AVAILABLE' } });
    await prisma.user.update({ where: { id: user.id }, data: { email: null } });
    expect(await code(emailRewardVoucher(user, reward.id, NOW))).toBe('EMAIL_NOT_VERIFIED');
    expect(await prisma.devMail.count()).toBe(0);
  });
});

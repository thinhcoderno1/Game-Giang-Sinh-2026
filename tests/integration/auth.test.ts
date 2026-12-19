import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import {
  authenticatePassword,
  registerWithPassword,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  resetTokenValid,
  verifyEmail,
} from '@/lib/auth/accounts';
import { resolveGoogleIdentity, type GoogleIdentity } from '@/lib/auth/google';
import { safeReturnTo } from '@/lib/auth/login';
import { forgotSchema, loginSchema, registerSchema } from '@/lib/auth/schemas';
import { playGap, verificationGap } from '@/lib/auth/session';
import { createPasswordResetLink } from '@/lib/admin/services';
import { claimFinal, requestRedemption } from '@/lib/services/rewards';
import { sha256 } from '@/lib/security/crypto';
import { recordReferralOnLogin, tryQualifyReferralForInvitee } from '@/lib/services/referrals';
import { ensureParticipant } from '@/lib/services/participants';
import { startRun } from '@/lib/services/runs';
import { getCampaign } from '@/lib/campaign/service';
import { REFERRAL } from '@/lib/campaign/definition';
import { completeLevels, makeUser, resetDb, setupCampaign, vn } from './helpers';

const NOW = vn('2026-12-19 10:00');
const PW = 'Mật khẩu Giáng sinh 2026!';

async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'OK';
  } catch (e) {
    return (e as { code?: string }).code ?? 'THROWN';
  }
}

/** Lấy token từ thư mới nhất trong hộp thư giả lập (EMAIL_TRANSPORT=dev) */
async function lastMailToken(to: string): Promise<string> {
  const m = await prisma.devMail.findFirstOrThrow({ where: { to }, orderBy: { createdAt: 'desc' } });
  const t = /[?&]token=([A-Za-z0-9_-]+)/.exec(m.text)?.[1];
  if (!t) throw new Error('no token in mail');
  return t;
}

/** Xác minh tài khoản qua link email (khi có máy chủ gửi mail) */
async function verifyViaMail(u: { id: string; email: string | null }) {
  const fresh = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
  await resendVerification(fresh);
  return verifyEmail(await lastMailToken(fresh.email!), NOW);
}

async function register(email = `nguoi.choi.${Math.random().toString(36).slice(2, 8)}@example.test`, name = 'Nguyễn Thị Ánh Tuyết') {
  const b = registerSchema.parse({ name, email, password: PW, confirmPassword: PW, acceptTerms: true });
  return registerWithPassword({ name: b.name, email: b.email, password: b.password }, NOW);
}

const gid = (over: Partial<GoogleIdentity> = {}): GoogleIdentity => ({
  sub: `g-${Math.random().toString(36).slice(2, 10)}`,
  email: `google.${Math.random().toString(36).slice(2, 8)}@gmail.test`,
  emailVerified: true,
  name: 'Trần Minh Đức',
  picture: null,
  ...over,
});
const ST = { linkUserId: null, returnTo: '/game' };

async function makeLegacyGoogleUser(g: GoogleIdentity) {
  return prisma.user.create({
    data: {
      email: g.email,
      emailVerifiedAt: NOW,
      verifiedAt: NOW,
      oauthAccounts: { create: { provider: 'google', providerSubject: g.sub, email: g.email } },
    },
  });
}

beforeEach(async () => {
  await resetDb();
  await setupCampaign();
});

describe('Form đăng ký / đăng nhập — kiểm tra dữ liệu (dùng chung client + server)', () => {
  it('họ tên tiếng Việt có dấu hợp lệ; trống / ký tự lạ bị từ chối', () => {
    expect(registerSchema.safeParse({ name: '  Đặng   Thị Ngọc Ánh ', email: 'a@b.vn', password: PW, confirmPassword: PW, acceptTerms: true }).data?.name).toBe('Đặng Thị Ngọc Ánh');
    const empty = registerSchema.safeParse({ name: '   ', email: 'a@b.vn', password: PW, confirmPassword: PW, acceptTerms: true });
    expect(empty.success).toBe(false);
    expect(registerSchema.safeParse({ name: '<script>', email: 'a@b.vn', password: PW, confirmPassword: PW, acceptTerms: true }).success).toBe(false);
  });
  it('email sai định dạng, mật khẩu < 8 ký tự, nhập lại không khớp, chưa đồng ý điều khoản → lỗi đúng ô', () => {
    const r = registerSchema.safeParse({ name: 'An', email: 'khong-phai-email', password: 'ngan', confirmPassword: 'khac', acceptTerms: false });
    expect(r.success).toBe(false);
    const paths = new Set(r.error!.issues.map((i) => String(i.path[0])));
    expect(paths.has('email')).toBe(true);
    expect(paths.has('password')).toBe(true);
    expect(paths.has('acceptTerms')).toBe(true);
    expect(paths.has('confirmPassword')).toBe(true); // báo cả khi các ô khác còn lỗi
    const noConfirm = registerSchema.safeParse({ name: 'An', email: 'a@b.vn', password: PW, confirmPassword: '', acceptTerms: true });
    expect(noConfirm.success).toBe(false);
    const mismatch = registerSchema.safeParse({ name: 'An', email: 'a@b.vn', password: PW, confirmPassword: PW + 'x', acceptTerms: true });
    expect(mismatch.error?.issues[0]).toMatchObject({ path: ['confirmPassword'], message: 'Mật khẩu nhập lại không khớp.' });
  });
  it('mật khẩu dài (passphrase 200 ký tự) được chấp nhận; email chuẩn hóa chữ thường', () => {
    const long = 'cụm từ rất dài '.repeat(13).slice(0, 200);
    expect(registerSchema.safeParse({ name: 'An', email: ' An.Nguyen@Example.VN ', password: long, confirmPassword: long, acceptTerms: true }).data?.email).toBe('an.nguyen@example.vn');
    expect(loginSchema.parse({ email: 'X@Y.VN', password: 'x' }).remember).toBe(false);
    expect(forgotSchema.safeParse({ email: 'sai' }).success).toBe(false);
  });
  it('chống open redirect: chỉ chấp nhận đường dẫn nội bộ', () => {
    expect(safeReturnTo('/game/abc')).toBe('/game/abc');
    expect(safeReturnTo('https://evil.test')).toBe('/game');
    expect(safeReturnTo('//evil.test')).toBe('/game');
    expect(safeReturnTo('/dang-nhap')).toBe('/game');
  });
});

describe('Đăng ký email + mật khẩu', () => {
  it('tạo tài khoản: mật khẩu băm Argon2id, chơi được ngay, chưa xác minh, KHÔNG gửi email', async () => {
    const u = await register('An.Nguyen@Example.Test');
    expect(u.email).toBe('an.nguyen@example.test');
    expect(u.passwordHash).toMatch(/^\$argon2id\$/);
    expect(u.passwordHash).not.toContain(PW);
    expect(playGap(u)).toBeNull();
    expect(verificationGap(u)?.code).toBe('EMAIL_NOT_VERIFIED');
    expect(await prisma.devMail.count({ where: { to: 'an.nguyen@example.test' } })).toBe(0);
    // Khi người chơi chủ động xin link xác minh qua email: token chỉ lưu dạng băm
    await resendVerification(u);
    expect((await prisma.devMail.findFirstOrThrow({ where: { to: 'an.nguyen@example.test' } })).subject).toMatch(/Xác minh email/);
    const token = await lastMailToken('an.nguyen@example.test');
    expect(await prisma.authToken.count({ where: { id: token } })).toBe(0);
    expect(await prisma.authToken.count({ where: { id: sha256(token), purpose: 'EMAIL_VERIFY' } })).toBe(1);
  });

  it('email đã tồn tại (khác hoa/thường) → EMAIL_TAKEN; gửi đồng thời → chỉ 1 tài khoản', async () => {
    await register('trung@example.test');
    expect(await code(register('TRUNG@example.test'))).toBe('EMAIL_TAKEN');
    const results = await Promise.all(Array.from({ length: 5 }, () => code(register('dongthoi@example.test'))));
    expect(results.filter((r) => r === 'OK')).toHaveLength(1);
    expect(results.filter((r) => r === 'EMAIL_TAKEN')).toHaveLength(4);
    expect(await prisma.user.count({ where: { email: 'dongthoi@example.test' } })).toBe(1);
  });

  it('chưa xác minh: vẫn có lượt mặc định và chơi được; KHÔNG mở được kho quà, KHÔNG gửi yêu cầu dùng quà', async () => {
    const u = await register();
    await ensureParticipant(await getCampaign(), u, NOW);
    expect(await prisma.runGrant.count({ where: { userId: u.id, source: 'DEFAULT' } })).toBe(1);
    const run = await startRun(u, NOW);
    expect(await code(claimFinal(u, run.runId, NOW))).toBe('EMAIL_NOT_VERIFIED');
    expect(await code(requestRedemption(u, '00000000-0000-4000-8000-000000000000', {}, NOW))).toBe('EMAIL_NOT_VERIFIED');
    // Xác minh bằng Google (đang đăng nhập) → hết bị chặn ở bước xác minh
    const r = await resolveGoogleIdentity(gid(), { linkUserId: u.id, returnTo: '/game' }, NOW);
    if (r.kind !== 'login') throw new Error('expected login');
    expect(verificationGap(r.user)).toBeNull();
    expect(await code(requestRedemption(r.user, '00000000-0000-4000-8000-000000000000', {}, NOW))).toBe('NOT_FOUND');
  });
});

describe('Xác minh qua link email (khi có SMTP)', () => {
  it('link hợp lệ → xác minh; dùng lại → INVALID_TOKEN', async () => {
    const u = await register('xacthuc@example.test');
    await resendVerification(u);
    const token = await lastMailToken('xacthuc@example.test');
    const v = await verifyEmail(token, NOW);
    expect(v.id).toBe(u.id);
    expect(verificationGap(v)).toBeNull();
    expect(await prisma.runGrant.count({ where: { userId: u.id, source: 'DEFAULT' } })).toBe(1);
    expect(await code(verifyEmail(token, NOW))).toBe('INVALID_TOKEN');
    expect(await code(verifyEmail('khong-ton-tai-token-0123456789', NOW))).toBe('INVALID_TOKEN');
  });

  it('token hết hạn → INVALID_TOKEN', async () => {
    await resendVerification(await register('hethan@example.test'));
    const token = await lastMailToken('hethan@example.test');
    await prisma.authToken.update({ where: { id: sha256(token) }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await code(verifyEmail(token, NOW))).toBe('INVALID_TOKEN');
  });

  it('gửi lại: chặn spam (≥ 60 giây), link cũ mất hiệu lực, link mới dùng được', async () => {
    const u = await register('guilai@example.test');
    await resendVerification(u);
    const first = await lastMailToken('guilai@example.test');
    expect(await code(resendVerification(u))).toBe('RATE_LIMITED');
    await prisma.authToken.updateMany({ where: { userId: u.id }, data: { createdAt: new Date(Date.now() - 61_000) } });
    await resendVerification(u);
    const second = await lastMailToken('guilai@example.test');
    expect(second).not.toBe(first);
    expect(await code(verifyEmail(first, NOW))).toBe('INVALID_TOKEN');
    await verifyEmail(second, NOW);
    const fresh = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(await code(resendVerification(fresh))).toBe('CONFLICT'); // đã xác thực
  });

  it('gửi lại tối đa 5 thư/giờ', async () => {
    const u = await register('nhieu@example.test');
    await resendVerification(u);
    for (let i = 0; i < 4; i++) {
      await prisma.authToken.updateMany({ where: { userId: u.id }, data: { createdAt: new Date(Date.now() - 61_000) } });
      await resendVerification(u);
    }
    await prisma.authToken.updateMany({ where: { userId: u.id }, data: { createdAt: new Date(Date.now() - 61_000) } });
    expect(await code(resendVerification(u))).toBe('RATE_LIMITED');
  });
});

describe('Đăng nhập email + mật khẩu', () => {
  it('đúng mật khẩu → OK; sai mật khẩu và email không tồn tại → cùng một thông báo chung', async () => {
    await register('dangnhap@example.test');
    const ok = await authenticatePassword({ email: 'dangnhap@example.test', password: PW }, NOW);
    expect(ok.email).toBe('dangnhap@example.test');
    const wrong = await authenticatePassword({ email: 'dangnhap@example.test', password: 'sai mật khẩu' }, NOW).catch((e: Error) => e.message);
    const missing = await authenticatePassword({ email: 'khongco@example.test', password: 'sai mật khẩu' }, NOW).catch((e: Error) => e.message);
    expect(wrong).toBe('Email hoặc mật khẩu không đúng.');
    expect(missing).toBe(wrong);
  });

  it('tài khoản bị khóa → ACCOUNT_BLOCKED (chỉ sau khi đúng mật khẩu)', async () => {
    const u = await register('khoa@example.test');
    await prisma.user.update({ where: { id: u.id }, data: { accountStatus: 'LOCKED' } });
    expect(await code(authenticatePassword({ email: 'khoa@example.test', password: 'sai' }, NOW))).toBe('INVALID_CREDENTIALS');
    expect(await code(authenticatePassword({ email: 'khoa@example.test', password: PW }, NOW))).toBe('ACCOUNT_BLOCKED');
  });

  it('tài khoản chỉ dùng Google (không mật khẩu) → thông báo chung, không lộ thông tin', async () => {
    const g = gid({ email: 'chigoogle@gmail.test' });
    await makeLegacyGoogleUser(g);
    expect(await code(authenticatePassword({ email: g.email, password: 'bất kỳ mật khẩu' }, NOW))).toBe('INVALID_CREDENTIALS');
  });
});

describe('Quên / đặt lại mật khẩu', () => {
  it('email không tồn tại → không lỗi, không gửi thư (không tiết lộ)', async () => {
    await requestPasswordReset('khongco@example.test');
    expect(await prisma.devMail.count({ where: { to: 'khongco@example.test' } })).toBe(0);
  });

  it('luồng đầy đủ: gửi link → mật khẩu mới → mật khẩu cũ hết tác dụng, phiên cũ bị thu hồi, token dùng 1 lần', async () => {
    const u = await register('quen@example.test');
    await prisma.session.create({ data: { id: 'old-session', userId: u.id, expiresAt: new Date(Date.now() + 86_400_000) } });
    await requestPasswordReset('quen@example.test');
    const token = await lastMailToken('quen@example.test');
    expect(await resetTokenValid(token)).toBe(true);
    await resetPassword(token, 'mật khẩu mới thật dài 123', NOW);
    expect(await resetTokenValid(token)).toBe(false);
    expect(await code(resetPassword(token, 'lần hai thử lại 123', NOW))).toBe('INVALID_TOKEN');
    expect(await code(authenticatePassword({ email: 'quen@example.test', password: PW }, NOW))).toBe('INVALID_CREDENTIALS');
    await authenticatePassword({ email: 'quen@example.test', password: 'mật khẩu mới thật dài 123' }, NOW);
    const s = await prisma.session.findUniqueOrThrow({ where: { id: 'old-session' } });
    expect(s.expiresAt.getTime()).toBeLessThanOrEqual(Date.now());
    // Nhận được thư đặt lại = sở hữu email → tài khoản được coi là đã xác minh
    expect(verificationGap(await prisma.user.findUniqueOrThrow({ where: { id: u.id } }))).toBeNull();
  });

  it('hỗ trợ thủ công (chưa có SMTP): admin tạo link → đặt lại được, KHÔNG tính là xác minh; ANALYST không được tạo', async () => {
    const u = await register('hotro@example.test');
    const op = { id: '11111111-1111-4111-8111-111111111111', username: 'ops', role: 'OPERATOR' as const };
    expect(await code(createPasswordResetLink({ ...op, role: 'ANALYST' }, u.id, 'phiếu #12'))).toBe('FORBIDDEN');
    expect(await code(createPasswordResetLink(op, u.id, ''))).toBe('VALIDATION_FAILED');
    const { url } = await createPasswordResetLink(op, u.id, 'phiếu hỗ trợ #12');
    const token = new URL(url).searchParams.get('token')!;
    const t = await prisma.authToken.findUniqueOrThrow({ where: { id: sha256(token) } });
    expect(t.expiresAt.getTime() - t.createdAt.getTime()).toBe(24 * 3600_000);
    const logs = await prisma.auditLog.findMany({ where: { action: 'ADMIN_PASSWORD_RESET_LINK' } });
    expect(logs).toHaveLength(1);
    expect(JSON.stringify(logs.map((l) => [l.reason, l.beforeJson, l.afterJson]))).not.toContain(token);
    await resetPassword(token, 'mật khẩu mới do hỗ trợ 2026', NOW);
    await authenticatePassword({ email: 'hotro@example.test', password: 'mật khẩu mới do hỗ trợ 2026' }, NOW);
    expect(verificationGap(await prisma.user.findUniqueOrThrow({ where: { id: u.id } }))?.code).toBe('EMAIL_NOT_VERIFIED');
    expect(await code(resetPassword(token, 'dùng lại lần hai 2026', NOW))).toBe('INVALID_TOKEN');
  });

  it('link đặt lại hết hạn sau 30 phút', async () => {
    await register('hethan2@example.test');
    await requestPasswordReset('hethan2@example.test');
    const token = await lastMailToken('hethan2@example.test');
    const t = await prisma.authToken.findUniqueOrThrow({ where: { id: sha256(token) } });
    expect(t.expiresAt.getTime() - t.createdAt.getTime()).toBe(30 * 60_000);
    await prisma.authToken.update({ where: { id: t.id }, data: { expiresAt: new Date(Date.now() - 1) } });
    expect(await code(resetPassword(token, 'mật khẩu mới thật dài', NOW))).toBe('INVALID_TOKEN');
  });
});

describe('Google OAuth — đăng nhập và liên kết tài khoản hiện có', () => {
  it('email mới → chuyển sang đăng ký bằng email và mật khẩu', async () => {
    const g = gid();
    expect(await resolveGoogleIdentity(g, { ...ST, returnTo: '/rewards' }, NOW))
      .toEqual({ kind: 'register-with-email', returnTo: '/rewards' });
    expect(await prisma.user.count({ where: { email: g.email } })).toBe(0);
    expect(await prisma.oAuthAccount.count({ where: { providerSubject: g.sub } })).toBe(0);
  });

  it('tài khoản cũ đã liên kết Google vẫn đăng nhập vào đúng tài khoản', async () => {
    const g = gid();
    const user = await makeLegacyGoogleUser(g);
    const result = await resolveGoogleIdentity(g, ST, NOW);
    expect(result).toMatchObject({ kind: 'login', user: { id: user.id, passwordHash: null } });
    expect(await prisma.user.count({ where: { email: g.email } })).toBe(1);
  });

  it('email Google chưa xác minh → từ chối', async () => {
    expect(await code(resolveGoogleIdentity(gid({ emailVerified: false }), ST, NOW))).toBe('EMAIL_NOT_VERIFIED');
  });

  it('trùng email tài khoản ĐÃ xác thực → KHÔNG tự liên kết; xác nhận bằng mật khẩu mới liên kết', async () => {
    const u = await register('lienket@example.test');
    await verifyViaMail(u);
    const g = gid({ email: 'lienket@example.test' });
    const r = await resolveGoogleIdentity(g, ST, NOW);
    expect(r.kind).toBe('confirm-link');
    expect(await prisma.oAuthAccount.count({ where: { userId: u.id } })).toBe(0);
    expect(await prisma.user.count({ where: { email: 'lienket@example.test' } })).toBe(1);
    if (r.kind !== 'confirm-link') return;
    // Sai mật khẩu → không liên kết
    expect(await code(authenticatePassword({ email: 'lienket@example.test', password: 'sai', linkToken: r.token }, NOW))).toBe('INVALID_CREDENTIALS');
    expect(await prisma.oAuthAccount.count({ where: { userId: u.id } })).toBe(0);
    await authenticatePassword({ email: 'lienket@example.test', password: PW, linkToken: r.token }, NOW);
    expect(await prisma.oAuthAccount.count({ where: { userId: u.id, providerSubject: g.sub } })).toBe(1);
    const again = await resolveGoogleIdentity(g, ST, NOW);
    expect(again.kind === 'login' && again.user.id).toBe(u.id);
    // Mật khẩu cũ vẫn giữ nguyên (không ghi đè tài khoản)
    await authenticatePassword({ email: 'lienket@example.test', password: PW }, NOW);
  });

  it('token liên kết của người khác không liên kết được vào tài khoản mình', async () => {
    await verifyViaMail(await register('chu@example.test'));
    const r = await resolveGoogleIdentity(gid({ email: 'chu@example.test' }), ST, NOW);
    const other = await register('khac@example.test');
    if (r.kind !== 'confirm-link') throw new Error('expected confirm-link');
    await authenticatePassword({ email: 'khac@example.test', password: PW, linkToken: r.token }, NOW);
    expect(await prisma.oAuthAccount.count({ where: { userId: other.id } })).toBe(0);
  });

  it('trùng email tài khoản CHƯA xác thực → Google chứng minh quyền sở hữu: liên kết, gỡ mật khẩu chưa xác thực, thu hồi phiên', async () => {
    const squatter = await register('nannhan@example.test');
    await prisma.session.create({ data: { id: 'squat-session', userId: squatter.id, expiresAt: new Date(Date.now() + 86_400_000) } });
    const r = await resolveGoogleIdentity(gid({ email: 'nannhan@example.test' }), ST, NOW);
    if (r.kind !== 'login') throw new Error('expected login');
    expect(r.user.id).toBe(squatter.id); // không tạo tài khoản trùng
    expect(r.user.passwordHash).toBeNull();
    expect(verificationGap(r.user)).toBeNull();
    expect((await prisma.session.findUniqueOrThrow({ where: { id: 'squat-session' } })).expiresAt.getTime()).toBeLessThanOrEqual(Date.now());
    expect(await code(authenticatePassword({ email: 'nannhan@example.test', password: PW }, NOW))).toBe('INVALID_CREDENTIALS');
  });

  it('đang đăng nhập bấm liên kết Google → liên kết vào chính tài khoản; Google đã thuộc người khác → CONFLICT', async () => {
    const me = await register('toi@example.test');
    const g = gid();
    const r = await resolveGoogleIdentity(g, { linkUserId: me.id, returnTo: '/game' }, NOW);
    expect(r.kind === 'login' && r.user.id).toBe(me.id);
    expect(await prisma.oAuthAccount.count({ where: { userId: me.id } })).toBe(1);
    const other = await register('nguoikhac@example.test');
    expect(await code(resolveGoogleIdentity(g, { linkUserId: other.id, returnTo: '/game' }, NOW))).toBe('CONFLICT');
  });
});

describe('Referral với tài khoản Game mới', () => {
  async function inviter() {
    const u = await makeUser();
    const p = await ensureParticipant(await getCampaign(), u, NOW);
    return { u, code: p.referralCode };
  }

  it('đăng ký thủ công qua link mời: PENDING; xong 3 màn đầu nhưng chưa xác minh → vẫn PENDING; xác minh Google → QUALIFIED ngay', async () => {
    const { u: inv, code: ref } = await inviter();
    const at = new Date(NOW.getTime() - 60_000);
    const invitee = await register('duocmoi@example.test');
    await recordReferralOnLogin(invitee, true, { code: ref, at: at.getTime() }, NOW);
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: invitee.id } })).status).toBe('PENDING');
    expect(await prisma.runGrant.count({ where: { userId: inv.id, source: 'REFERRAL' } })).toBe(0);
    // Chơi được ngay, xong 3 màn đầu — chưa xác minh nên lượt mời CHƯA được tính
    const run = await startRun(invitee, vn('2026-12-20 10:00'));
    await completeLevels(invitee, run.runId, REFERRAL.qualifyingLevels, vn('2026-12-20 10:00'));
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: invitee.id } })).status).toBe('PENDING');
    // Xác minh bằng Google → lượt mời được xét và tính ngay
    await resolveGoogleIdentity(gid(), { linkUserId: invitee.id, returnTo: '/game' }, vn('2026-12-20 10:01'));
    expect((await prisma.referral.findFirstOrThrow({ where: { inviteeId: invitee.id } })).status).toBe('QUALIFIED');
    // Gọi lại nhiều lần / đồng thời → không cộng trùng
    await Promise.all(Array.from({ length: 5 }, () => tryQualifyReferralForInvitee(invitee.id, vn('2026-12-20 10:05'))));
    expect(await prisma.referral.count({ where: { inviterId: inv.id, status: 'QUALIFIED' } })).toBe(1);
    expect(await prisma.pointEvent.count({ where: { userId: inv.id } })).toBe(0);
  });

  it('đăng nhập Google qua link mời bằng tài khoản cũ không tạo lượt mời', async () => {
    const { code: ref } = await inviter();
    const at = new Date(NOW.getTime() - 60_000);
    const g = gid();
    const user = await makeLegacyGoogleUser(g);
    const r = await resolveGoogleIdentity(g, ST, NOW);
    if (r.kind !== 'login') throw new Error('expected login');
    await recordReferralOnLogin(r.user, false, { code: ref, at: at.getTime() }, NOW);
    expect(await prisma.referral.count({ where: { inviteeId: user.id } })).toBe(0);
  });

  it('không tự giới thiệu; đăng ký lại cùng email không tạo lượt mời mới', async () => {
    const me = await register('tumoi@example.test');
    const p = await ensureParticipant(await getCampaign(), me, NOW);
    await recordReferralOnLogin(me, true, { code: p.referralCode, at: NOW.getTime() - 60_000 }, NOW);
    expect(await prisma.referral.count({ where: { inviteeId: me.id } })).toBe(0);
    expect(await code(register('tumoi@example.test'))).toBe('EMAIL_TAKEN');
  });
});

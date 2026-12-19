import 'server-only';
import type { User } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/db';
import { emailEnabled, getEnv } from '@/lib/env';
import { resetMail, sendMail, verificationMail } from '@/lib/email';
import { audit } from '@/lib/server/audit';
import { AppError } from '@/lib/server/errors';
import { linkGoogle } from './google';
import { hashUserPassword, verifyUserPassword } from './password';
import { revokeAllSessions } from './session';
import { consumeToken, issueToken, lastIssuedAt, peekToken } from './tokens';
import { markIdentityVerified } from './verify';

/** Gửi lại email xác thực / đặt lại mật khẩu: cách nhau ≥ 60 giây, tối đa 5 thư / giờ / tài khoản */
export const MAIL_COOLDOWN_MS = 60_000;
export const MAIL_PER_HOUR = 5;

function link(path: string, token: string): string {
  const u = new URL(path, getEnv().APP_BASE_URL);
  u.searchParams.set('token', token);
  return u.toString();
}

export function nameOf(u: Pick<User, 'displayName'>): string {
  return u.displayName?.trim() || 'bạn';
}

/** Đăng ký email + mật khẩu. Email trùng → EMAIL_TAKEN (unique ở DB chặn cả trường hợp gửi đồng thời). */
export async function registerWithPassword(input: { name: string; email: string; password: string }, now: Date): Promise<User> {
  const exists = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (exists) throw new AppError('EMAIL_TAKEN', 'Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng “Quên mật khẩu”.');
  const passwordHash = await hashUserPassword(input.password);
  let user: User;
  try {
    user = await prisma.user.create({
      // Kích hoạt ngay để chơi. Email được xác minh riêng để nhận quà và mời bạn bè.
      data: { email: input.email, displayName: input.name, passwordHash, passwordChangedAt: now, verifiedAt: now, firstSeenAt: now, lastLoginAt: now },
    });
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002') throw new AppError('EMAIL_TAKEN', 'Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng “Quên mật khẩu”.');
    throw e;
  }
  await audit(prisma, { actorType: 'USER', actorId: user.id, action: 'ACCOUNT_REGISTERED', after: { method: 'password' } });
  return user;
}

export async function sendVerificationEmail(user: User, returnTo?: string): Promise<void> {
  if (!user.email || user.emailVerifiedAt) return;
  const token = await issueToken(user.id, 'EMAIL_VERIFY');
  const url = new URL(link('/xac-thuc-email/xac-nhan', token));
  if (returnTo) url.searchParams.set('returnTo', returnTo);
  await sendMail(verificationMail(user.email, nameOf(user), url.toString()));
}

/** Gửi lại email xác thực (người dùng đang đăng nhập). Giới hạn tần suất lưu ở DB. */
export async function resendVerification(user: User, returnTo?: string): Promise<{ retryAfterSec: number }> {
  if (!emailEnabled()) throw new AppError('INTEGRATION_UNAVAILABLE', 'Chưa hỗ trợ xác minh qua email. Vui lòng xác minh bằng Google.');
  if (!user.email) throw new AppError('VALIDATION_FAILED', 'Tài khoản chưa có email.');
  if (user.emailVerifiedAt) throw new AppError('CONFLICT', 'Email của bạn đã được xác minh.');
  await assertMailQuota(user.id, 'EMAIL_VERIFY');
  await sendVerificationEmail(user, returnTo);
  return { retryAfterSec: MAIL_COOLDOWN_MS / 1000 };
}

async function assertMailQuota(userId: string, purpose: 'EMAIL_VERIFY' | 'PASSWORD_RESET'): Promise<void> {
  const { last, lastHour } = await lastIssuedAt(userId, purpose);
  if (last && Date.now() - last.getTime() < MAIL_COOLDOWN_MS) {
    const wait = Math.ceil((MAIL_COOLDOWN_MS - (Date.now() - last.getTime())) / 1000);
    throw new AppError('RATE_LIMITED', `Vui lòng đợi ${wait} giây trước khi gửi lại.`, { retryable: true, retryAfterSec: wait });
  }
  if (lastHour >= MAIL_PER_HOUR) throw new AppError('RATE_LIMITED', 'Bạn đã gửi quá nhiều email trong 1 giờ. Vui lòng thử lại sau.', { retryable: true, retryAfterSec: 3600 });
}

/** Xác minh qua link email (token một lần) → tài khoản đã xác minh; referral PENDING → VERIFIED (chưa cộng thưởng) */
export async function verifyEmail(token: string, now: Date): Promise<User> {
  const t = await consumeToken(token, 'EMAIL_VERIFY');
  if (!t) throw new AppError('INVALID_TOKEN', 'Liên kết xác thực không hợp lệ hoặc đã hết hạn. Vui lòng gửi lại email xác thực.');
  return markIdentityVerified(t.userId, now, 'email_link');
}

/** Số lần đăng nhập sai liên tiếp theo email (bộ nhớ tiến trình) → bắt CAPTCHA từ lần thứ 4 */
const failures = new Map<string, { n: number; at: number }>();
export const LOGIN_CAPTCHA_AFTER = 3;
export function loginFailures(email: string): number {
  const f = failures.get(email);
  if (!f || Date.now() - f.at > 15 * 60_000) return 0;
  return f.n;
}
function noteFailure(email: string): void {
  if (failures.size > 50_000) failures.clear();
  failures.set(email, { n: loginFailures(email) + 1, at: Date.now() });
}

/**
 * Kiểm tra email + mật khẩu. Thông báo lỗi chung (không tiết lộ email có tồn tại hay không).
 * linkToken: xác nhận liên kết Google đang chờ cho CHÍNH tài khoản này.
 */
export async function authenticatePassword(input: { email: string; password: string; linkToken?: string }, now: Date): Promise<User> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const okPw = await verifyUserPassword(input.password, user?.passwordHash ?? null);
  if (!user || !okPw) {
    noteFailure(input.email);
    // Cùng một thông báo cho mọi trường hợp (sai mật khẩu / không có tài khoản / tài khoản chỉ dùng Google)
    throw new AppError('INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng.');
  }
  if (user.accountStatus !== 'ACTIVE') throw new AppError('ACCOUNT_BLOCKED', 'Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ InterData.');
  failures.delete(input.email);
  if (input.linkToken) {
    const pending = await peekToken(input.linkToken, 'GOOGLE_LINK');
    if (pending && pending.userId === user.id) {
      const consumed = await consumeToken(input.linkToken, 'GOOGLE_LINK');
      const d = consumed?.data as { sub?: string; email?: string } | null;
      if (d?.sub && d.email) {
        await linkGoogle(user.id, { sub: d.sub, email: d.email }, now);
        await audit(prisma, { actorType: 'USER', actorId: user.id, action: 'GOOGLE_LINKED', after: { via: 'password_confirmed' } });
      }
    }
  }
  return user;
}

/**
 * Quên mật khẩu: LUÔN trả cùng một kết quả cho người gọi (route chạy hàm này sau khi đã phản hồi).
 * Chỉ gửi thư khi email tồn tại và chưa vượt giới hạn gửi.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  if (!emailEnabled()) return; // không có máy chủ gửi mail → trang Quên mật khẩu hướng dẫn liên hệ hỗ trợ
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.email || user.accountStatus !== 'ACTIVE') return;
  try {
    await assertMailQuota(user.id, 'PASSWORD_RESET');
  } catch {
    return; // im lặng — không tiết lộ
  }
  const token = await issueToken(user.id, 'PASSWORD_RESET');
  await sendMail(resetMail(user.email, nameOf(user), link('/dat-lai-mat-khau', token)));
  await audit(prisma, { actorType: 'USER', actorId: user.id, action: 'PASSWORD_RESET_REQUESTED' });
}

export async function resetTokenValid(token: string): Promise<boolean> {
  return !!(await peekToken(token, 'PASSWORD_RESET'));
}

/** Đặt mật khẩu mới bằng token một lần; thu hồi mọi phiên; email được coi là đã xác thực (đã nhận thư). */
export async function resetPassword(token: string, password: string, now: Date): Promise<void> {
  const passwordHash = await hashUserPassword(password);
  const t = await consumeToken(token, 'PASSWORD_RESET');
  if (!t) throw new AppError('INVALID_TOKEN', 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.');
  await prisma.user.update({ where: { id: t.userId }, data: { passwordHash, passwordChangedAt: now } });
  await revokeAllSessions(t.userId);
  // Link nhận qua email = chứng minh sở hữu email. Link do admin cấp (hỗ trợ thủ công) thì KHÔNG coi là xác minh.
  if ((t.data as { via?: string } | null)?.via !== 'admin') await markIdentityVerified(t.userId, now, 'password_reset');
  await audit(prisma, { actorType: 'USER', actorId: t.userId, action: 'PASSWORD_RESET' });
}

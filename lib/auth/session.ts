import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { getEnv } from '@/lib/env';
import { randomToken, sha256 } from '@/lib/security/crypto';
import { AppError } from '@/lib/server/errors';
import type { User } from '@/lib/generated/prisma/client';

export const SESSION_COOKIE = 'dq_session';
/** "Ghi nhớ đăng nhập": 30 ngày, cookie bền. Không ghi nhớ: cookie phiên trình duyệt, hết hạn phía server sau 1 ngày. */
const SESSION_TTL_MS = 30 * 24 * 3600 * 1000;
const SHORT_SESSION_TTL_MS = 24 * 3600 * 1000;

export function secureCookies(): boolean {
  return getEnv().APP_BASE_URL.startsWith('https://');
}

/** Tạo session mới (xoay vòng: xóa session cũ nếu có) — gọi sau khi đăng nhập thành công */
export async function createSession(
  userId: string,
  meta: { ipHash: string | null; uaHash: string | null; deviceHash?: string | null },
  opts: { remember?: boolean } = {},
): Promise<void> {
  const remember = opts.remember ?? true;
  const jar = await cookies();
  const old = jar.get(SESSION_COOKIE)?.value;
  // Xoay vòng: phiên cũ hết hạn ngay (giữ bản ghi để đối soát thiết bị/chống gian lận, không còn dùng được)
  if (old) await prisma.session.updateMany({ where: { id: sha256(old) }, data: { expiresAt: new Date() } });
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + (remember ? SESSION_TTL_MS : SHORT_SESSION_TTL_MS));
  await prisma.session.create({ data: { id: sha256(token), userId, expiresAt, ipHash: meta.ipHash, uaHash: meta.uaHash, deviceHash: meta.deviceHash ?? null } });
  jar.set(SESSION_COOKIE, token, { httpOnly: true, secure: secureCookies(), sameSite: 'lax', path: '/', ...(remember ? { expires: expiresAt } : {}) });
}

/** Thu hồi mọi phiên của tài khoản (sau khi đặt lại mật khẩu / gỡ mật khẩu chưa xác thực) */
export async function revokeAllSessions(userId: string): Promise<void> {
  await prisma.session.updateMany({ where: { userId, expiresAt: { gt: new Date() } }, data: { expiresAt: new Date() } });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await prisma.session.updateMany({ where: { id: sha256(token) }, data: { expiresAt: new Date() } });
  jar.delete(SESSION_COOKIE);
}

/** Người dùng hiện tại (memo theo request). Không tin user ID từ payload. */
export const getSessionUser = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const s = await prisma.session.findUnique({ where: { id: sha256(token) }, include: { user: true } });
  if (!s || s.expiresAt.getTime() < Date.now()) return null;
  if (s.user.accountStatus !== 'ACTIVE') return null;
  if (Date.now() - s.lastSeenAt.getTime() > 10 * 60_000) {
    await prisma.session.update({ where: { id: s.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
  }
  return s.user;
});

export async function requireUser(): Promise<User> {
  const u = await getSessionUser();
  if (!u) throw new AppError('AUTH_REQUIRED', 'Vui lòng đăng nhập để tiếp tục.');
  return u;
}

export type VerificationGapCode = 'ACCOUNT_NOT_VERIFIED' | 'EMAIL_NOT_VERIFIED';

type Gap = { code: VerificationGapCode; message: string } | null;

/**
 * Quyền CHƠI (null = được chơi): tài khoản Game đã kích hoạt (verifiedAt — đặt ngay khi đăng ký).
 * Không cần xác minh email để chơi, tích điểm, đạt mốc.
 */
export function playGap(u: Pick<User, 'verifiedAt'>): Gap {
  if (!u.verifiedAt) return { code: 'ACCOUNT_NOT_VERIFIED', message: 'Tài khoản chưa được kích hoạt. Vui lòng liên hệ hỗ trợ InterData.' };
  return null;
}

/**
 * Đã XÁC MINH tài khoản (null = đã xác minh): bắt buộc để mở kho quà cuối, gửi yêu cầu dùng quà và để lượt mời được tính.
 * Xác minh bằng Google (email_verified) — hoặc link email nếu có SMTP.
 */
export function verificationGap(u: Pick<User, 'verifiedAt' | 'emailVerifiedAt'>): Gap {
  const g = playGap(u);
  if (g) return g;
  if (!u.emailVerifiedAt) {
    return { code: 'EMAIL_NOT_VERIFIED', message: 'Vui lòng xác minh tài khoản (bằng Google, chỉ 1 lần) để nhận quà.' };
  }
  return null;
}

/** API chơi game: đã đăng nhập + tài khoản đã kích hoạt */
export async function requirePlayer(): Promise<User> {
  const u = await requireUser();
  const gap = playGap(u);
  if (gap) throw new AppError(gap.code, gap.message);
  return u;
}

/** API nhận quà: đã xác minh tài khoản */
export async function requireVerifiedUser(): Promise<User> {
  const u = await requireUser();
  const gap = verificationGap(u);
  if (gap) throw new AppError(gap.code, gap.message);
  return u;
}

/** Phiên hiện tại (deviceHash / captchaAt) — dùng cho chống gian lận */
export async function getCurrentSession(): Promise<{ id: string; userId: string; deviceHash: string | null; captchaAt: Date | null; ipHash: string | null } | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  return prisma.session.findUnique({ where: { id: sha256(token) }, select: { id: true, userId: true, deviceHash: true, captchaAt: true, ipHash: true } });
}

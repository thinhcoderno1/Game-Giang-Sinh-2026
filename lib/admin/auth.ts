import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { getEnv } from '@/lib/env';
import { randomToken, sha256 } from '@/lib/security/crypto';
import { audit } from '@/lib/server/audit';
import { AppError } from '@/lib/server/errors';
import { verifyPassword } from './password';
import { assertRole, type AdminActor, type AdminRole } from './rbac';
import { verifyTotp } from './totp';

export const ADMIN_COOKIE = 'dq_admin';
const TTL_MS = 8 * 3600 * 1000;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

const GENERIC = 'Tên đăng nhập, mật khẩu hoặc mã xác thực không đúng.';

/**
 * Kiểm tra thông tin đăng nhập admin. Khóa tạm 15 phút sau 5 lần sai liên tiếp.
 * TOTP bắt buộc nếu admin đã thiết lập totpSecret. Thông báo lỗi chung (không lộ tài khoản tồn tại hay không).
 */
export async function verifyAdminCredentials(username: string, password: string, totpCode: string | undefined, now = new Date()): Promise<AdminActor> {
  const admin = await prisma.adminUser.findUnique({ where: { username } });
  if (!admin || !admin.active) {
    // tốn thời gian tương đương để tránh dò tài khoản
    verifyPassword(password, 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
    throw new AppError('AUTH_REQUIRED', GENERIC);
  }
  if (admin.lockedUntil && admin.lockedUntil > now) {
    throw new AppError('RATE_LIMITED', 'Tài khoản quản trị tạm khóa do nhập sai nhiều lần. Thử lại sau 15 phút.', {
      retryAfterSec: Math.ceil((admin.lockedUntil.getTime() - now.getTime()) / 1000),
    });
  }
  const okPw = verifyPassword(password, admin.passwordHash);
  const okTotp = admin.totpSecret ? !!totpCode && verifyTotp(admin.totpSecret, totpCode, now.getTime()) : true;
  if (!okPw || !okTotp) {
    const fails = admin.failedAttempts + 1;
    const lock = fails >= MAX_FAILS;
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { failedAttempts: lock ? 0 : fails, lockedUntil: lock ? new Date(now.getTime() + LOCK_MS) : admin.lockedUntil },
    });
    await audit(prisma, { actorType: 'ADMIN', actorId: admin.id, action: lock ? 'ADMIN_LOGIN_LOCKED' : 'ADMIN_LOGIN_FAILED', entityType: 'admin_user', entityId: admin.id });
    throw new AppError('AUTH_REQUIRED', GENERIC);
  }
  await prisma.adminUser.update({ where: { id: admin.id }, data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: now } });
  await audit(prisma, { actorType: 'ADMIN', actorId: admin.id, action: 'ADMIN_LOGIN', entityType: 'admin_user', entityId: admin.id });
  return { id: admin.id, username: admin.username, role: admin.role as AdminRole };
}

export async function createAdminSession(adminId: string): Promise<void> {
  const jar = await cookies();
  const old = jar.get(ADMIN_COOKIE)?.value;
  if (old) await prisma.adminSession.deleteMany({ where: { id: sha256(old) } });
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + TTL_MS);
  await prisma.adminSession.create({ data: { id: sha256(token), adminId, expiresAt } });
  await prisma.adminSession.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  jar.set(ADMIN_COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: getEnv().APP_BASE_URL.startsWith('https://'), path: '/', expires: expiresAt });
}

export async function destroyAdminSession(): Promise<void> {
  const jar = await cookies();
  const t = jar.get(ADMIN_COOKIE)?.value;
  if (t) await prisma.adminSession.deleteMany({ where: { id: sha256(t) } });
  jar.delete(ADMIN_COOKIE);
}

/** Admin hiện tại (role đọc từ DB mỗi request). null nếu không có phiên hợp lệ. */
export const getAdmin = cache(async (): Promise<AdminActor | null> => {
  const jar = await cookies();
  const t = jar.get(ADMIN_COOKIE)?.value;
  if (!t || t.length > 100) return null;
  const s = await prisma.adminSession.findUnique({ where: { id: sha256(t) }, include: { admin: true } });
  if (!s || s.expiresAt < new Date() || !s.admin.active) return null;
  return { id: s.admin.id, username: s.admin.username, role: s.admin.role as AdminRole };
});

export async function requireAdmin(roles: AdminRole[]): Promise<AdminActor> {
  const a = await getAdmin();
  assertRole(a, roles);
  return a;
}

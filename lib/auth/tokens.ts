import 'server-only';
import type { AuthTokenPurpose } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/db';
import { randomToken, sha256 } from '@/lib/security/crypto';

export const TOKEN_TTL_MS: Record<AuthTokenPurpose, number> = {
  EMAIL_VERIFY: 24 * 3600_000,
  PASSWORD_RESET: 30 * 60_000,
  GOOGLE_LINK: 15 * 60_000,
};

/**
 * Cấp token một lần. Trả về token thô (chỉ gửi qua email / URL), DB chỉ lưu sha256.
 * Token cùng mục đích cũ chưa dùng bị vô hiệu hóa → chỉ link mới nhất có hiệu lực.
 */
export async function issueToken(userId: string, purpose: AuthTokenPurpose, data?: object, ttlMs: number = TOKEN_TTL_MS[purpose]): Promise<string> {
  const raw = randomToken(32);
  const now = new Date();
  await prisma.$transaction([
    prisma.authToken.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: now } }),
    prisma.authToken.create({ data: { id: sha256(raw), userId, purpose, data: data ?? undefined, createdAt: now, expiresAt: new Date(now.getTime() + ttlMs) } }),
  ]);
  return raw;
}

/** Tiêu thụ token NGUYÊN TỬ (UPDATE ... WHERE used_at IS NULL): hai request đồng thời chỉ một request thành công. */
export async function consumeToken(raw: string, purpose: AuthTokenPurpose): Promise<{ userId: string; data: unknown } | null> {
  if (!raw || raw.length > 200) return null;
  const rows = await prisma.$queryRaw<{ user_id: string; data: unknown }[]>`
    UPDATE auth_tokens SET used_at = now()
    WHERE id = ${sha256(raw)} AND purpose = ${purpose}::"AuthTokenPurpose" AND used_at IS NULL AND expires_at > now()
    RETURNING user_id::text AS user_id, data`;
  const r = rows[0];
  return r ? { userId: r.user_id, data: r.data } : null;
}

/** Đọc (không tiêu thụ) — để hiển thị form đặt lại mật khẩu / liên kết */
export async function peekToken(raw: string, purpose: AuthTokenPurpose): Promise<{ userId: string; data: unknown } | null> {
  if (!raw || raw.length > 200) return null;
  const t = await prisma.authToken.findUnique({ where: { id: sha256(raw) } });
  if (!t || t.purpose !== purpose || t.usedAt || t.expiresAt.getTime() <= Date.now()) return null;
  return { userId: t.userId, data: t.data };
}

/** Thời điểm cấp token gần nhất (chống gửi lại email dồn dập — giới hạn lưu ở DB, đúng cả khi nhiều instance) */
export async function lastIssuedAt(userId: string, purpose: AuthTokenPurpose): Promise<{ last: Date | null; lastHour: number }> {
  const since = new Date(Date.now() - 3600_000);
  const [last, lastHour] = await Promise.all([
    prisma.authToken.findFirst({ where: { userId, purpose }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
    prisma.authToken.count({ where: { userId, purpose, createdAt: { gte: since } } }),
  ]);
  return { last: last?.createdAt ?? null, lastHour };
}

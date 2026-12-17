import { z } from 'zod';
import { prisma } from '@/lib/db';
import { devToolsEnabled, mockAuthEnabled } from '@/lib/env';
import { finishLogin, safeReturnTo } from '@/lib/auth/login';
import { assertCsrf } from '@/lib/security/csrf';
import { AppError } from '@/lib/server/errors';
import { getNow } from '@/lib/server/clock';
import { randomToken } from '@/lib/security/crypto';
import { fail, ok } from '@/lib/server/http';
import { readJson } from '@/lib/server/validation';

const body = z.union([
  z.object({ returnTo: z.string().max(200).optional(), portalUserId: z.string().min(1).max(80) }).strict(),
  z.object({ returnTo: z.string().max(200).optional(), create: z.object({ displayName: z.string().trim().min(1).max(40), verified: z.boolean() }).strict() }).strict(),
]);

/**
 * CHỈ development/test: đăng nhập nhanh bằng tài khoản giả lập (không email/mật khẩu) để thử gameplay.
 * Production: env.ts chặn ALLOW_MOCK_AUTH/DEV_TOOLS → route trả 404.
 */
export async function POST(req: Request) {
  try {
    if (!devToolsEnabled() || !mockAuthEnabled()) throw new AppError('NOT_FOUND', 'Not found');
    await assertCsrf();
    const b = body.parse(await readJson(req));
    const now = await getNow();
    let mockId: string;
    if ('create' in b) {
      mockId = `dev-${randomToken(6).toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      await prisma.mockPortalAccount.create({ data: { portalUserId: mockId, displayName: b.create.displayName, verified: b.create.verified, emailVerified: b.create.verified, createdAt: now } });
    } else {
      mockId = b.portalUserId;
    }
    const acc = await prisma.mockPortalAccount.findUnique({ where: { portalUserId: mockId } });
    if (!acc) throw new AppError('NOT_FOUND', 'Không có tài khoản giả lập này.');
    const existing = await prisma.user.findUnique({ where: { portalUserId: mockId } });
    const verifiedAt = acc.verified && acc.emailVerified ? now : null;
    const user =
      existing ??
      (await prisma.user.create({
        data: { portalUserId: mockId, displayName: acc.displayName, verifiedAt, emailVerifiedAt: verifiedAt, firstSeenAt: now, lastLoginAt: now },
      }));
    await finishLogin(user, { isNewUser: !existing, remember: true, method: 'dev' }, now);
    return ok({ redirect: safeReturnTo(b.returnTo) });
  } catch (e) {
    return fail(e);
  }
}

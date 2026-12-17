import 'server-only';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { User } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/db';
import { getEnv, googleEnabled } from '@/lib/env';
import { randomToken, sha256 } from '@/lib/security/crypto';
import { audit } from '@/lib/server/audit';
import { AppError } from '@/lib/server/errors';
import { normalizeEmail } from './schemas';
import { safeReturnTo } from './login';
import { revokeAllSessions } from './session';
import { issueToken } from './tokens';
import { markIdentityVerified } from './verify';

/**
 * Google OAuth 2.0 / OpenID Connect CHÍNH THỨC (Authorization Code + PKCE S256 + state + nonce).
 * Endpoint lấy từ discovery document công khai của Google (https://accounts.google.com/.well-known/openid-configuration).
 * Scope tối thiểu: openid email profile. Client secret chỉ dùng phía server (không bao giờ gửi xuống trình duyệt).
 */
const DISCOVERY_URL = 'https://accounts.google.com/.well-known/openid-configuration';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const STATE_TTL_MS = 10 * 60_000;

interface Discovery {
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
}
let discoveryCache: { at: number; doc: Discovery } | null = null;
let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

async function discover(): Promise<Discovery> {
  if (discoveryCache && Date.now() - discoveryCache.at < 6 * 3600_000) return discoveryCache.doc;
  const res = await fetch(DISCOVERY_URL, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new AppError('INTEGRATION_UNAVAILABLE', 'Không kết nối được Google, vui lòng thử lại.', { retryable: true });
  const doc = (await res.json()) as Discovery;
  discoveryCache = { at: Date.now(), doc };
  jwks = createRemoteJWKSet(new URL(doc.jwks_uri));
  return doc;
}

export function googleRedirectUri(): string {
  const e = getEnv();
  return e.GOOGLE_REDIRECT_URI || new URL('/auth/google/callback', e.APP_BASE_URL).toString();
}

/** Tạo URL chuyển sang Google. linkUserId: người đang đăng nhập muốn liên kết Google vào tài khoản của mình. */
export async function beginGoogle(returnTo: string | null, linkUserId: string | null): Promise<string> {
  if (!googleEnabled()) throw new AppError('INTEGRATION_UNAVAILABLE', 'Đăng nhập Google chưa được cấu hình.');
  const state = randomToken(24);
  const codeVerifier = randomToken(48);
  const nonce = randomToken(16);
  const codeChallenge = sha256(codeVerifier); // base64url(SHA-256) = S256
  await prisma.authState.create({
    data: { state, provider: 'google', codeVerifier, nonce, returnTo: safeReturnTo(returnTo), linkUserId, expiresAt: new Date(Date.now() + STATE_TTL_MS) },
  });
  await prisma.authState.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  const d = await discover();
  const u = new URL(d.authorization_endpoint);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('client_id', getEnv().GOOGLE_CLIENT_ID!);
  u.searchParams.set('redirect_uri', googleRedirectUri());
  u.searchParams.set('scope', 'openid email profile');
  u.searchParams.set('state', state);
  u.searchParams.set('nonce', nonce);
  u.searchParams.set('code_challenge', codeChallenge);
  u.searchParams.set('code_challenge_method', 'S256');
  u.searchParams.set('prompt', 'select_account');
  return u.toString();
}

export interface GoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  picture: string | null;
}

/** Đổi code lấy id_token và xác minh chữ ký / issuer / audience / hạn / nonce */
async function exchange(code: string, codeVerifier: string, nonce: string): Promise<GoogleIdentity> {
  const e = getEnv();
  const d = await discover();
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: googleRedirectUri(),
    client_id: e.GOOGLE_CLIENT_ID!,
    client_secret: e.GOOGLE_CLIENT_SECRET!,
    code_verifier: codeVerifier,
  });
  const res = await fetch(d.token_endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new AppError('AUTH_REQUIRED', 'Đăng nhập Google không thành công, vui lòng thử lại.', { retryable: true });
  const tokens = (await res.json()) as { id_token?: string };
  if (!tokens.id_token || !jwks) throw new AppError('AUTH_REQUIRED', 'Google không trả về thông tin xác thực hợp lệ.');
  const { payload } = await jwtVerify(tokens.id_token, jwks, { issuer: ISSUERS, audience: e.GOOGLE_CLIENT_ID!, clockTolerance: 30 });
  if (payload.nonce !== nonce) throw new AppError('AUTH_REQUIRED', 'Phiên đăng nhập Google không hợp lệ.');
  const p = payload as Record<string, unknown>;
  if (typeof payload.sub !== 'string' || typeof p.email !== 'string') throw new AppError('AUTH_REQUIRED', 'Tài khoản Google không cung cấp email.');
  return {
    sub: payload.sub,
    email: normalizeEmail(p.email),
    emailVerified: p.email_verified === true,
    name: typeof p.name === 'string' ? p.name.slice(0, 60) : null,
    picture: typeof p.picture === 'string' && p.picture.startsWith('https://') ? p.picture.slice(0, 500) : null,
  };
}

export type GoogleOutcome =
  | { kind: 'login'; user: User; isNewUser: boolean; returnTo: string }
  /** Email Google trùng tài khoản đã xác thực: KHÔNG tự liên kết — người dùng xác nhận bằng mật khẩu */
  | { kind: 'confirm-link'; token: string; email: string; returnTo: string };

/**
 * Xử lý callback Google. Quy tắc liên kết an toàn:
 * 1. Google subject đã liên kết → đăng nhập tài khoản đó.
 * 2. Đang đăng nhập và bấm "Liên kết Google" → liên kết vào chính tài khoản đó.
 * 3. Email chưa có tài khoản → tạo tài khoản mới (email đã được Google xác minh, không cần mật khẩu).
 * 4. Email trùng tài khoản CHƯA xác thực email → Google chứng minh quyền sở hữu email: liên kết, đánh dấu đã xác thực,
 *    GỠ mật khẩu chưa xác thực và thu hồi mọi phiên (chống chiếm tài khoản đăng ký trước bằng email người khác).
 *    Tài khoản chưa xác thực chưa thể chơi nên không mất tiến độ.
 * 5. Email trùng tài khoản ĐÃ xác thực → chờ người dùng nhập mật khẩu để xác nhận liên kết (không tạo trùng, không ghi đè).
 */
export async function completeGoogle(code: string, state: string, now: Date): Promise<GoogleOutcome> {
  const rows = await prisma.$queryRaw<{ code_verifier: string; nonce: string; return_to: string | null; link_user_id: string | null }[]>`
    DELETE FROM auth_states WHERE state = ${state} AND provider = 'google' AND expires_at > now()
    RETURNING code_verifier, nonce, return_to, link_user_id::text AS link_user_id`;
  const st = rows[0];
  if (!st) throw new AppError('INVALID_TOKEN', 'Phiên đăng nhập Google đã hết hạn, vui lòng thử lại.');
  const g = await exchange(code, st.code_verifier, st.nonce);
  return resolveGoogleIdentity(g, { linkUserId: st.link_user_id, returnTo: safeReturnTo(st.return_to) }, now);
}

/** Áp dụng quy tắc liên kết cho một danh tính Google ĐÃ xác minh chữ ký (tách riêng để kiểm thử không cần gọi Google) */
export async function resolveGoogleIdentity(g: GoogleIdentity, st: { linkUserId: string | null; returnTo: string }, now: Date): Promise<GoogleOutcome> {
  if (!g.emailVerified) throw new AppError('EMAIL_NOT_VERIFIED', 'Email Google chưa được Google xác minh. Vui lòng dùng tài khoản Google khác hoặc đăng ký bằng email.');
  const returnTo = st.returnTo;

  const linked = await prisma.oAuthAccount.findUnique({ where: { provider_providerSubject: { provider: 'google', providerSubject: g.sub } }, include: { user: true } });
  if (linked) {
    if (st.linkUserId && st.linkUserId !== linked.userId) throw new AppError('CONFLICT', 'Tài khoản Google này đã liên kết với một tài khoản khác.');
    await prisma.oAuthAccount.update({ where: { id: linked.id }, data: { lastUsedAt: now } });
    return { kind: 'login', user: await markIdentityVerified(linked.user.id, now, 'google'), isNewUser: false, returnTo };
  }

  if (st.linkUserId) {
    const me = await prisma.user.findUnique({ where: { id: st.linkUserId } });
    if (!me) throw new AppError('AUTH_REQUIRED', 'Vui lòng đăng nhập lại.');
    await linkGoogle(me.id, g, now);
    await audit(prisma, { actorType: 'USER', actorId: me.id, action: 'GOOGLE_LINKED', after: { via: 'signed_in' } });
    // Xác minh tài khoản bằng Google (1 Google ↔ 1 tài khoản Game, unique ở DB)
    return { kind: 'login', user: await markIdentityVerified(me.id, now, 'google_link'), isNewUser: false, returnTo };
  }

  const existing = await prisma.user.findUnique({ where: { email: g.email } });
  if (!existing) {
    try {
      const user = await prisma.user.create({
        data: {
          email: g.email,
          displayName: g.name,
          avatarUrl: g.picture,
          emailVerifiedAt: now,
          verifiedAt: now,
          firstSeenAt: now,
          lastLoginAt: now,
          oauthAccounts: { create: { provider: 'google', providerSubject: g.sub, email: g.email, createdAt: now, lastUsedAt: now } },
        },
      });
      await audit(prisma, { actorType: 'USER', actorId: user.id, action: 'ACCOUNT_REGISTERED', after: { method: 'google' } });
      return { kind: 'login', user, isNewUser: true, returnTo };
    } catch (e) {
      // Hai callback đồng thời cùng email/subject → unique chặn; thử lại theo nhánh "đã tồn tại"
      if ((e as { code?: string }).code !== 'P2002') throw e;
      return completeExisting(g, now, returnTo);
    }
  }
  return completeExisting(g, now, returnTo, existing);
}

async function completeExisting(g: GoogleIdentity, now: Date, returnTo: string, known?: User): Promise<GoogleOutcome> {
  const existing = known ?? (await prisma.user.findUnique({ where: { email: g.email } }));
  if (!existing) throw new AppError('CONFLICT', 'Vui lòng thử đăng nhập lại.', { retryable: true });
  if (existing.accountStatus !== 'ACTIVE') throw new AppError('ACCOUNT_BLOCKED', 'Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ InterData.');
  const sub = await prisma.oAuthAccount.findUnique({ where: { provider_providerSubject: { provider: 'google', providerSubject: g.sub } } });
  if (sub?.userId === existing.id) return { kind: 'login', user: existing, isNewUser: false, returnTo };

  if (!existing.emailVerifiedAt) {
    await linkGoogle(existing.id, g, now);
    // Tài khoản email chưa xác minh trùng email Google: Google chứng minh quyền sở hữu email → gỡ mật khẩu
    // (có thể do người khác đăng ký giữ chỗ) và thu hồi mọi phiên, rồi xác minh.
    await prisma.user.update({
      where: { id: existing.id },
      data: { passwordHash: null, passwordChangedAt: now, avatarUrl: existing.avatarUrl ?? g.picture },
    });
    await revokeAllSessions(existing.id);
    const user = await markIdentityVerified(existing.id, now, 'google');
    await audit(prisma, { actorType: 'USER', actorId: existing.id, action: 'GOOGLE_LINKED', after: { via: 'unverified_takeover_protection', passwordRemoved: !!existing.passwordHash } });
    return { kind: 'login', user, isNewUser: false, returnTo };
  }

  const token = await issueToken(existing.id, 'GOOGLE_LINK', { sub: g.sub, email: g.email, picture: g.picture });
  return { kind: 'confirm-link', token, email: g.email, returnTo };
}

/** Tạo liên kết Google ↔ tài khoản. Unique (provider, subject) và (user, provider) chặn trùng ở DB. */
export async function linkGoogle(userId: string, g: Pick<GoogleIdentity, 'sub' | 'email'>, now: Date): Promise<void> {
  try {
    await prisma.oAuthAccount.create({ data: { userId, provider: 'google', providerSubject: g.sub, email: g.email, createdAt: now, lastUsedAt: now } });
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002') {
      const owner = await prisma.oAuthAccount.findUnique({ where: { provider_providerSubject: { provider: 'google', providerSubject: g.sub } } });
      if (owner?.userId === userId) return;
      throw new AppError('CONFLICT', 'Tài khoản đã liên kết một tài khoản Google khác, hoặc tài khoản Google này đã thuộc về người khác.');
    }
    throw e;
  }
}

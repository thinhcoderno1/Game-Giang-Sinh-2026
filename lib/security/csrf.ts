import 'server-only';
import { cookies, headers } from 'next/headers';
import { getEnv } from '@/lib/env';
import { AppError } from '@/lib/server/errors';
import { hmac, randomToken, safeEqual } from './crypto';

export const CSRF_COOKIE = 'dq_csrf';
export const CSRF_HEADER = 'x-csrf-token';

export function issueCsrfToken(): string {
  const nonce = randomToken(18);
  return `${nonce}.${hmac(getEnv().SESSION_SECRET, `csrf:${nonce}`)}`;
}

function validToken(token: string): boolean {
  const [nonce, sig] = token.split('.');
  if (!nonce || !sig) return false;
  return safeEqual(sig, hmac(getEnv().SESSION_SECRET, `csrf:${nonce}`));
}

/**
 * Bảo vệ CSRF cho mọi mutation dùng cookie:
 * 1. Origin (hoặc Referer) phải trùng APP_BASE_URL; Sec-Fetch-Site không được là cross-site.
 * 2. Double-submit token có ký: header x-csrf-token == cookie dq_csrf và chữ ký hợp lệ.
 */
export async function assertCsrf(): Promise<void> {
  const h = await headers();
  const expected = new URL(getEnv().APP_BASE_URL).origin;
  const origin = h.get('origin');
  const referer = h.get('referer');
  const site = h.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') throw new AppError('CSRF_FAILED', 'Yêu cầu không hợp lệ (cross-site).');
  const src = origin ?? (referer ? safeOrigin(referer) : null);
  if (!src || src !== expected) throw new AppError('CSRF_FAILED', 'Yêu cầu không hợp lệ (origin).');
  const jar = await cookies();
  const cookie = jar.get(CSRF_COOKIE)?.value;
  const header = h.get(CSRF_HEADER);
  if (!cookie || !header || !safeEqual(cookie, header) || !validToken(cookie)) {
    throw new AppError('CSRF_FAILED', 'Phiên làm việc đã thay đổi, vui lòng tải lại trang.', { retryable: true });
  }
}

function safeOrigin(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

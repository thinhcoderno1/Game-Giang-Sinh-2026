import 'server-only';
import { AppError } from '@/lib/server/errors';

/**
 * Rate limit cửa sổ cố định, lưu trong bộ nhớ tiến trình.
 * GIỚI HẠN: chỉ đúng khi chạy 1 instance. Nhiều instance → cần Redis (xem OPEN_ISSUES.md).
 * Không khóa theo IP khi không xác định được IP (tránh chặn chung người dùng sau NAT).
 */
interface Bucket {
  count: number;
  resetAt: number;
}
const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

export interface Limit {
  limit: number;
  windowSec: number;
}

export const LIMITS = {
  authStart: { limit: 20, windowSec: 60 },
  // Tài khoản Game: theo IP rộng (văn phòng dùng chung IP) + theo email/tài khoản chặt hơn
  authRegister: { limit: 30, windowSec: 600 },
  authLogin: { limit: 60, windowSec: 300 },
  authLoginEmail: { limit: 10, windowSec: 900 },
  authForgot: { limit: 20, windowSec: 600 },
  authForgotEmail: { limit: 3, windowSec: 900 },
  authReset: { limit: 20, windowSec: 600 },
  authVerify: { limit: 30, windowSec: 600 },
  authResend: { limit: 10, windowSec: 600 },
  runStart: { limit: 10, windowSec: 60 },
  challengeStart: { limit: 30, windowSec: 60 },
  challengeProgress: { limit: 240, windowSec: 60 },
  challengeSubmit: { limit: 30, windowSec: 60 },
  claim: { limit: 10, windowSec: 60 },
  captcha: { limit: 20, windowSec: 300 },
  onboard: { limit: 10, windowSec: 60 },
  redeem: { limit: 10, windowSec: 60 },
  read: { limit: 240, windowSec: 60 },
  adminLogin: { limit: 10, windowSec: 300 },
  admin: { limit: 300, windowSec: 60 },
  // Theo IP: rộng hơn nhiều vì văn phòng/trường học dùng chung IP
  ipMutation: { limit: 600, windowSec: 60 },
} satisfies Record<string, Limit>;

export function hit(key: string, l: Limit, now = Date.now()): { allowed: boolean; retryAfterSec: number } {
  if (now - lastSweep > 60_000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    lastSweep = now;
  }
  let b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + l.windowSec * 1000 };
    buckets.set(key, b);
  }
  b.count++;
  return { allowed: b.count <= l.limit, retryAfterSec: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) };
}

export function enforce(name: keyof typeof LIMITS, subject: string, ipHash?: string | null): void {
  const r = hit(`${name}:${subject}`, LIMITS[name]);
  if (!r.allowed) {
    throw new AppError('RATE_LIMITED', 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.', { retryable: true, retryAfterSec: r.retryAfterSec });
  }
  if (ipHash) {
    const ri = hit(`ip:${ipHash}`, LIMITS.ipMutation);
    if (!ri.allowed) {
      throw new AppError('RATE_LIMITED', 'Có quá nhiều yêu cầu từ mạng của bạn, vui lòng thử lại sau.', { retryable: true, retryAfterSec: ri.retryAfterSec });
    }
  }
}

export function resetRateLimits(): void {
  buckets.clear();
}

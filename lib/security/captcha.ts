import 'server-only';
import { prisma } from '@/lib/db';
import { getEnv } from '@/lib/env';
import { AppError } from '@/lib/server/errors';
import { CAPTCHA_SCORE } from './risk-rules';

/**
 * CAPTCHA CÓ ĐIỀU KIỆN (V2 §5): chỉ yêu cầu khi điểm rủi ro của tài khoản ≥ CAPTCHA_SCORE,
 * và chỉ một lần mỗi CAPTCHA_TTL_MS cho mỗi phiên. Người chơi bình thường không bao giờ thấy CAPTCHA.
 *
 * Nhà cung cấp:
 * - none: tắt (mặc định).
 * - mock: CHỈ development/test (env.ts chặn ở staging/production) — token "mock-pass" là hợp lệ.
 * - turnstile: Cloudflare Turnstile (cần TURNSTILE_SITE_KEY/SECRET do InterData cấp; CSP mở challenges.cloudflare.com).
 * CAPTCHA không phải bảo vệ tuyệt đối chống bot — chỉ là một lớp trong nhiều lớp.
 */
export const CAPTCHA_TTL_MS = 6 * 3600_000;

export function captchaProvider(): 'none' | 'mock' | 'turnstile' {
  return getEnv().CAPTCHA_PROVIDER;
}

export function captchaNeeded(riskScore: number, session: { captchaAt: Date | null } | null, now: Date): boolean {
  if (captchaProvider() === 'none') return false;
  if (riskScore < CAPTCHA_SCORE) return false;
  if (session?.captchaAt && now.getTime() - session.captchaAt.getTime() < CAPTCHA_TTL_MS) return false;
  return true;
}

/** Ném CAPTCHA_REQUIRED nếu cần — gọi ở các thao tác có giá trị (bắt đầu lượt, nộp minigame, mở kho quà) */
export function assertCaptcha(riskScore: number, session: { captchaAt: Date | null } | null, now: Date): void {
  if (captchaNeeded(riskScore, session, now)) {
    throw new AppError('CAPTCHA_REQUIRED', 'Vui lòng xác minh bạn không phải máy để tiếp tục.', { retryable: true });
  }
}

async function verifyTurnstile(token: string, ip: string | null): Promise<boolean> {
  const secret = getEnv().TURNSTILE_SECRET_KEY;
  if (!secret) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

/** Kiểm tra một token CAPTCHA (provider none → luôn hợp lệ) */
export async function verifyCaptchaToken(token: string | undefined, ip: string | null): Promise<boolean> {
  const provider = captchaProvider();
  if (provider === 'none') return true;
  if (!token) return false;
  if (provider === 'mock') return token === 'mock-pass';
  return verifyTurnstile(token, ip);
}

/**
 * CAPTCHA cho form công khai có nguy cơ bot/spam (đăng ký, quên mật khẩu, gửi lại email, đăng nhập sai nhiều lần).
 * Với Turnstile, widget thường tự vượt qua mà người dùng không phải thao tác.
 */
export async function assertFormCaptcha(token: string | undefined, ip: string | null): Promise<void> {
  if (!(await verifyCaptchaToken(token, ip))) {
    throw new AppError('CAPTCHA_REQUIRED', 'Vui lòng hoàn tất bước xác minh chống bot rồi thử lại.', { retryable: true });
  }
}

/** Xác minh token CAPTCHA và đánh dấu phiên đã vượt CAPTCHA */
export async function solveCaptcha(sessionId: string, token: string, ip: string | null, now: Date): Promise<void> {
  const okToken = await verifyCaptchaToken(token, ip);
  if (!okToken) throw new AppError('CAPTCHA_REQUIRED', 'Xác minh không thành công, vui lòng thử lại.', { retryable: true });
  await prisma.session.update({ where: { id: sessionId }, data: { captchaAt: now } });
}

/** Cấu hình hiển thị widget cho client (site key là thông tin công khai theo thiết kế Turnstile) */
export function captchaConfig(): { provider: 'none' | 'mock' | 'turnstile'; siteKey: string | null } {
  const provider = captchaProvider();
  return { provider, siteKey: provider === 'turnstile' ? (getEnv().TURNSTILE_SITE_KEY ?? null) : null };
}

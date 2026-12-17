import { after } from 'next/server';
import { forgotSchema } from '@/lib/auth/schemas';
import { requestPasswordReset } from '@/lib/auth/accounts';
import { emailEnabled } from '@/lib/env';
import { assertFormCaptcha } from '@/lib/security/captcha';
import { AppError } from '@/lib/server/errors';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { fail, ok } from '@/lib/server/http';
import { readJson } from '@/lib/server/validation';

/**
 * Quên mật khẩu. Phản hồi GIỐNG NHAU dù email có tồn tại hay không; việc tra cứu + gửi thư chạy SAU khi đã phản hồi
 * (không lộ qua thời gian xử lý).
 */
export async function POST(req: Request) {
  try {
    await assertCsrf();
    if (!emailEnabled()) throw new AppError('INTEGRATION_UNAVAILABLE', 'Chưa hỗ trợ gửi email đặt lại mật khẩu. Vui lòng liên hệ hỗ trợ InterData.');
    const meta = await getRequestMeta();
    enforce('authForgot', meta.ipHash ?? 'anon', meta.ipHash);
    const b = forgotSchema.parse(await readJson(req));
    await assertFormCaptcha(b.captchaToken, meta.ip);
    let allowed = true;
    try {
      enforce('authForgotEmail', b.email);
    } catch {
      allowed = false; // im lặng: vẫn trả cùng thông báo
    }
    if (allowed) {
      after(() => requestPasswordReset(b.email).catch((e) => console.error('[auth] reset request failed', e instanceof Error ? e.name : 'unknown')));
    }
    return ok({ message: 'Nếu email này đã đăng ký, chúng tôi đã gửi liên kết đặt lại mật khẩu. Vui lòng kiểm tra hộp thư (cả mục Spam).' });
  } catch (e) {
    return fail(e);
  }
}

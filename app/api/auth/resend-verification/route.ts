import { resendSchema } from '@/lib/auth/schemas';
import { resendVerification } from '@/lib/auth/accounts';
import { safeReturnTo } from '@/lib/auth/login';
import { requireUser } from '@/lib/auth/session';
import { assertFormCaptcha } from '@/lib/security/captcha';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { fail, ok } from '@/lib/server/http';
import { readJson } from '@/lib/server/validation';

/** Gửi lại email xác thực: ≥ 60 giây/lần, tối đa 5 thư/giờ (đếm ở DB) + CAPTCHA */
export async function POST(req: Request) {
  try {
    await assertCsrf();
    const user = await requireUser();
    const meta = await getRequestMeta();
    enforce('authResend', user.id, meta.ipHash);
    const b = resendSchema.parse(await readJson(req));
    await assertFormCaptcha(b.captchaToken, meta.ip);
    return ok(await resendVerification(user, safeReturnTo(b.returnTo)));
  } catch (e) {
    return fail(e);
  }
}

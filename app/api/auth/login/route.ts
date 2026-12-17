import { loginSchema } from '@/lib/auth/schemas';
import { authenticatePassword, LOGIN_CAPTCHA_AFTER, loginFailures } from '@/lib/auth/accounts';
import { finishLogin, safeReturnTo } from '@/lib/auth/login';
import { playGap } from '@/lib/auth/session';
import { assertFormCaptcha } from '@/lib/security/captcha';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';
import { readJson } from '@/lib/server/validation';

/** Đăng nhập email + mật khẩu. Sai ≥ 3 lần liên tiếp → bắt buộc CAPTCHA (khi CAPTCHA được bật). */
export async function POST(req: Request) {
  try {
    await assertCsrf();
    const meta = await getRequestMeta();
    enforce('authLogin', meta.ipHash ?? 'anon', meta.ipHash);
    const b = loginSchema.parse(await readJson(req));
    enforce('authLoginEmail', b.email);
    if (loginFailures(b.email) >= LOGIN_CAPTCHA_AFTER) await assertFormCaptcha(b.captchaToken, meta.ip);
    const now = await getNow();
    const user = await authenticatePassword({ email: b.email, password: b.password, linkToken: b.linkToken }, now);
    await finishLogin(user, { isNewUser: false, remember: b.remember, method: 'password' }, now);
    return ok({ redirect: playGap(user) ? '/xac-thuc-email' : safeReturnTo(b.returnTo) });
  } catch (e) {
    return fail(e);
  }
}

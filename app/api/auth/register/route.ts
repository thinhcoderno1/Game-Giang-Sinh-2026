import { registerSchema } from '@/lib/auth/schemas';
import { registerWithPassword } from '@/lib/auth/accounts';
import { finishLogin, safeReturnTo } from '@/lib/auth/login';
import { assertFormCaptcha } from '@/lib/security/captcha';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';
import { readJson } from '@/lib/server/validation';

/** Đăng ký email + mật khẩu → đăng nhập và vào chơi ngay (không cần xác thực email) */
export async function POST(req: Request) {
  try {
    await assertCsrf();
    const meta = await getRequestMeta();
    enforce('authRegister', meta.ipHash ?? 'anon', meta.ipHash);
    const b = registerSchema.parse(await readJson(req));
    await assertFormCaptcha(b.captchaToken, meta.ip);
    const now = await getNow();
    const user = await registerWithPassword({ name: b.name, email: b.email, password: b.password }, now);
    await finishLogin(user, { isNewUser: true, remember: true, method: 'password' }, now);
    return ok({ redirect: safeReturnTo(b.returnTo ?? null) });
  } catch (e) {
    return fail(e);
  }
}

import { getCurrentSession, requireUser } from '@/lib/auth/session';
import { captchaProvider, solveCaptcha } from '@/lib/security/captcha';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { getEnv } from '@/lib/env';
import { AppError } from '@/lib/server/errors';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';
import { captchaBody, readJson } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';

/** Cấu hình CAPTCHA công khai (site key là thông tin công khai theo thiết kế của nhà cung cấp) */
export async function GET() {
  try {
    await requireUser();
    const provider = captchaProvider();
    return ok({ provider, siteKey: provider === 'turnstile' ? (getEnv().TURNSTILE_SITE_KEY ?? null) : null });
  } catch (e) {
    return fail(e);
  }
}

/** Xác minh token CAPTCHA cho phiên hiện tại */
export async function POST(req: Request) {
  try {
    await assertCsrf();
    const body = captchaBody.parse(await readJson(req));
    const user = await requireUser();
    const meta = await getRequestMeta();
    enforce('captcha', user.id, meta.ipHash);
    const session = await getCurrentSession();
    if (!session || session.userId !== user.id) throw new AppError('AUTH_REQUIRED', 'Vui lòng đăng nhập lại.');
    await solveCaptcha(session.id, body.token, meta.ip, await getNow());
    return ok({ verified: true });
  } catch (e) {
    return fail(e);
  }
}

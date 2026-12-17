import { resetSchema } from '@/lib/auth/schemas';
import { resetPassword } from '@/lib/auth/accounts';
import { destroySession } from '@/lib/auth/session';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';
import { readJson } from '@/lib/server/validation';

/** Đặt mật khẩu mới bằng token một lần → mọi phiên bị thu hồi → về trang đăng nhập */
export async function POST(req: Request) {
  try {
    await assertCsrf();
    const meta = await getRequestMeta();
    enforce('authReset', meta.ipHash ?? 'anon', meta.ipHash);
    const b = resetSchema.parse(await readJson(req));
    await resetPassword(b.token, b.password, await getNow());
    await destroySession();
    return ok({ redirect: '/dang-nhap?thongbao=dat-lai-mat-khau' });
  } catch (e) {
    return fail(e);
  }
}

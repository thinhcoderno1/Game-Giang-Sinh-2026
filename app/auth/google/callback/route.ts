import { NextResponse, type NextRequest } from 'next/server';
import { completeGoogle } from '@/lib/auth/google';
import { finishLogin } from '@/lib/auth/login';
import { getSessionUser, playGap } from '@/lib/auth/session';
import { getEnv } from '@/lib/env';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { AppError } from '@/lib/server/errors';
import { getNow } from '@/lib/server/clock';

export const dynamic = 'force-dynamic';

/** Callback Google. Người dùng hủy / lỗi / state không hợp lệ → về trang đăng nhập kèm thông báo. Không log URL (chứa code). */
export async function GET(req: NextRequest) {
  const base = getEnv().APP_BASE_URL;
  const sp = req.nextUrl.searchParams;
  const to = (path: string) => NextResponse.redirect(new URL(path, base), 303);
  // Đang đăng nhập (xác minh tài khoản bằng Google) → báo lỗi ở trang xác minh; chưa đăng nhập → trang đăng nhập
  const signedIn = !!(await getSessionUser().catch(() => null));
  const fail = (loi: string) => to(signedIn ? `/xac-thuc-email?loi=${loi}` : `/dang-nhap?loi=${loi}`);
  if (sp.get('error')) return fail(sp.get('error') === 'access_denied' ? 'google-huy' : 'google');
  const code = sp.get('code');
  const state = sp.get('state');
  if (!code || !state || code.length > 2048 || state.length > 200) return fail('google');
  try {
    const meta = await getRequestMeta();
    enforce('authStart', meta.ipHash ?? 'anon');
    const now = await getNow();
    const r = await completeGoogle(code, state, now);
    if (r.kind === 'confirm-link') {
      const q = new URLSearchParams({ lienket: r.token, email: r.email, returnTo: r.returnTo });
      return to(`/dang-nhap?${q.toString()}`);
    }
    if (r.kind === 'register-with-email') {
      const q = new URLSearchParams({ thongbao: 'dang-ky-email', returnTo: r.returnTo });
      return to(`/dang-ky?${q.toString()}`);
    }
    await finishLogin(r.user, { isNewUser: false, remember: true, method: 'google' }, now);
    return to(playGap(r.user) ? '/xac-thuc-email' : r.returnTo);
  } catch (e) {
    console.error('[auth/google/callback] failed:', e instanceof Error ? e.message : 'unknown');
    if (e instanceof AppError && e.code === 'CONFLICT') return fail('google-da-lien-ket');
    if (e instanceof AppError && e.code === 'EMAIL_NOT_VERIFIED') return fail('google-email');
    if (e instanceof AppError && e.code === 'ACCOUNT_BLOCKED') return to('/dang-nhap?loi=bi-khoa');
    return fail('google');
  }
}

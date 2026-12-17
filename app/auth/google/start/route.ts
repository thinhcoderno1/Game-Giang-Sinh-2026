import { NextResponse, type NextRequest } from 'next/server';
import { beginGoogle } from '@/lib/auth/google';
import { getSessionUser } from '@/lib/auth/session';
import { getEnv } from '@/lib/env';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';

export const dynamic = 'force-dynamic';

/** Chuyển sang Google (state + PKCE + nonce lưu server). ?link=1 khi người đang đăng nhập muốn liên kết Google. */
export async function GET(req: NextRequest) {
  const base = getEnv().APP_BASE_URL;
  let linking = false;
  try {
    const meta = await getRequestMeta();
    enforce('authStart', meta.ipHash ?? 'anon');
    linking = req.nextUrl.searchParams.get('link') === '1';
    const me = linking ? await getSessionUser() : null;
    const url = await beginGoogle(req.nextUrl.searchParams.get('returnTo'), me?.id ?? null);
    return NextResponse.redirect(url, 303);
  } catch (e) {
    console.error('[auth/google/start]', e instanceof Error ? e.message : 'unknown');
    return NextResponse.redirect(new URL(linking ? '/xac-thuc-email?loi=google' : '/dang-nhap?loi=google', base), 303);
  }
}

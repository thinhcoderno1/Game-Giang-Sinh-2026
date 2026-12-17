import { NextResponse, type NextRequest } from 'next/server';
import { getEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

/** Tương thích link cũ: chuyển tới trang đăng nhập tài khoản Game (giữ returnTo) */
export async function GET(req: NextRequest) {
  const u = new URL('/dang-nhap', getEnv().APP_BASE_URL);
  const r = req.nextUrl.searchParams.get('returnTo');
  if (r) u.searchParams.set('returnTo', r);
  return NextResponse.redirect(u, 303);
}

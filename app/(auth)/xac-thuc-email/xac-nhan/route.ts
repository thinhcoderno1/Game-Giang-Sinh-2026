import { NextResponse, type NextRequest } from 'next/server';
import { verifyEmail } from '@/lib/auth/accounts';
import { safeReturnTo } from '@/lib/auth/login';
import { getSessionUser } from '@/lib/auth/session';
import { getEnv } from '@/lib/env';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { getNow } from '@/lib/server/clock';

export const dynamic = 'force-dynamic';

/** Liên kết trong email xác thực. Token một lần, hạn 24 giờ. Không log URL (chứa token). */
export async function GET(req: NextRequest) {
  const base = getEnv().APP_BASE_URL;
  const token = req.nextUrl.searchParams.get('token') ?? '';
  try {
    const meta = await getRequestMeta();
    enforce('authVerify', meta.ipHash ?? 'anon');
    const user = await verifyEmail(token, await getNow());
    const me = await getSessionUser();
    const returnTo = req.nextUrl.searchParams.get('returnTo');
    const requested = new URL(safeReturnTo(returnTo), base);
    const game = new URL('/game', base);
    const destination = requested.origin === game.origin ? requested : game;
    if (me?.id === user.id) {
      destination.searchParams.set('xacthuc', '1');
      return NextResponse.redirect(destination, 303);
    }
    const login = new URL('/dang-nhap?thongbao=da-xac-thuc', base);
    if (returnTo) login.searchParams.set('returnTo', destination.pathname + destination.search);
    return NextResponse.redirect(login, 303);
  } catch {
    return NextResponse.redirect(new URL('/xac-thuc-email?loi=lien-ket', base), 303);
  }
}

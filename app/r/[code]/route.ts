import { NextResponse, type NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { getEnv } from '@/lib/env';
import { getCampaign } from '@/lib/campaign/service';
import { secureCookies } from '@/lib/auth/session';
import { signPayload, verifyPayload } from '@/lib/security/crypto';
import { REF_COOKIE, REFERRAL_CODE_RE, type RefAttribution } from '@/lib/services/referrals';
import { getNow } from '@/lib/server/clock';

export const dynamic = 'force-dynamic';

/** Link giới thiệu: lưu attribution first-touch trong cookie ký (không ghi nhận chỉ vì click) */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const base = getEnv().APP_BASE_URL;
  const code = (await ctx.params).code.toUpperCase();
  const target = new URL('/?invited=1', base);
  if (!REFERRAL_CODE_RE.test(code)) return NextResponse.redirect(new URL('/', base), 303);
  try {
    const now = await getNow();
    const campaign = await getCampaign();
    const jar = await cookies();
    const existing = verifyPayload<RefAttribution>('ref', jar.get(REF_COOKIE)?.value);
    if (!existing && now < campaign.endAt) {
      jar.set(REF_COOKIE, signPayload('ref', { code, at: now.getTime() } satisfies RefAttribution), {
        httpOnly: true,
        secure: secureCookies(),
        sameSite: 'lax',
        path: '/',
        expires: campaign.endAt,
      });
    }
  } catch {
    /* không chặn người dùng nếu lỗi */
  }
  return NextResponse.redirect(target, 303);
}

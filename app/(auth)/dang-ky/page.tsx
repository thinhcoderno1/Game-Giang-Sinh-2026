import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { RegisterForm } from '@/components/auth/RegisterForm';
import { safeReturnTo } from '@/lib/auth/login';
import { getSessionUser, playGap } from '@/lib/auth/session';
import { googleEnabled } from '@/lib/env';
import { captchaConfig } from '@/lib/security/captcha';
import { REF_COOKIE } from '@/lib/services/referrals';

export const metadata: Metadata = { title: 'Đăng ký', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function RegisterPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const returnTo = safeReturnTo(sp.returnTo);
  const user = await getSessionUser();
  if (user) redirect(playGap(user) ? '/xac-thuc-email' : returnTo);
  // Có link giới thiệu (cookie ký, giữ nguyên qua đăng ký thủ công và chuyển hướng Google)
  const invited = !!(await cookies()).get(REF_COOKIE)?.value;
  return (
    <>
      <h1 className="auth-title">Tạo tài khoản chơi game</h1>
      <p className="auth-sub">Chỉ mất 1 phút. Không cần tài khoản Portal để tham gia.</p>
      <RegisterForm captcha={captchaConfig()} googleEnabled={googleEnabled()} returnTo={returnTo} invited={invited} />
    </>
  );
}

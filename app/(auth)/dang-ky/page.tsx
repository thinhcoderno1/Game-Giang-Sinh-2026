import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { RegisterForm } from '@/components/auth/RegisterForm';
import { FormAlert } from '@/components/auth/fields';
import { safeReturnTo } from '@/lib/auth/login';
import { getSessionUser, playGap } from '@/lib/auth/session';
import { captchaConfig } from '@/lib/security/captcha';
import { REF_COOKIE } from '@/lib/services/referrals';

export const metadata: Metadata = { title: 'Đăng ký', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function RegisterPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const returnTo = safeReturnTo(sp.returnTo);
  const user = await getSessionUser();
  if (user) redirect(playGap(user) ? '/xac-thuc-email' : returnTo);
  const invited = !!(await cookies()).get(REF_COOKIE)?.value;
  return (
    <>
      <h1 className="auth-title">Tạo tài khoản chơi game</h1>
      <p className="auth-sub">Chỉ mất 1 phút. Không cần tài khoản Portal để tham gia.</p>
      {sp.thongbao === 'dang-ky-email' && (
        <FormAlert tone="info">Hãy tạo tài khoản Game bằng email và mật khẩu để bắt đầu chơi.</FormAlert>
      )}
      <RegisterForm captcha={captchaConfig()} returnTo={returnTo} invited={invited} />
    </>
  );
}

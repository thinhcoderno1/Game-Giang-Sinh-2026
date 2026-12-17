import type { Metadata } from 'next';
import Link from 'next/link';
import { ResetForm } from '@/components/auth/RecoveryForms';
import { FormAlert } from '@/components/auth/fields';
import { resetTokenValid } from '@/lib/auth/accounts';

export const metadata: Metadata = { title: 'Đặt lại mật khẩu', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

export default async function ResetPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { token = '' } = await searchParams;
  const valid = token.length >= 20 && token.length <= 200 && (await resetTokenValid(token));
  return (
    <>
      <h1 className="auth-title">Đặt mật khẩu mới</h1>
      {valid ? (
        <>
          <p className="auth-sub">Mật khẩu mới sẽ thay mật khẩu cũ và đăng xuất mọi thiết bị.</p>
          <ResetForm token={token} />
        </>
      ) : (
        <div className="auth-form">
          <FormAlert tone="error">Liên kết đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được sử dụng.</FormAlert>
          <Link href="/quen-mat-khau" className="btn btn-primary auth-submit">Gửi liên kết mới</Link>
        </div>
      )}
    </>
  );
}

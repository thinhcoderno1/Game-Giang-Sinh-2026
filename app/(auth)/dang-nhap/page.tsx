import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/auth/LoginForm';
import { safeReturnTo } from '@/lib/auth/login';
import { getSessionUser, playGap } from '@/lib/auth/session';
import { captchaConfig } from '@/lib/security/captcha';
import { devToolsEnabled, googleEnabled, mockAuthEnabled } from '@/lib/env';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Đăng nhập', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const NOTICES: Record<string, { tone: 'error' | 'success' | 'info'; text: string }> = {
  'dat-lai-mat-khau': { tone: 'success', text: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.' },
  'da-xac-thuc': { tone: 'success', text: 'Tài khoản đã được xác minh. Đăng nhập để tiếp tục hành trình!' },
  'google-huy': { tone: 'info', text: 'Bạn đã hủy đăng nhập bằng Google.' },
  google: { tone: 'error', text: 'Không thể đăng nhập bằng Google lúc này. Vui lòng thử lại hoặc dùng email và mật khẩu.' },
  'google-email': { tone: 'error', text: 'Email Google của bạn chưa được Google xác minh. Vui lòng dùng tài khoản Google khác hoặc đăng ký bằng email.' },
  'google-da-lien-ket': { tone: 'error', text: 'Tài khoản Google này đã liên kết với một tài khoản khác.' },
  'lien-ket': { tone: 'error', text: 'Liên kết xác minh không hợp lệ, đã hết hạn hoặc đã được dùng. Đăng nhập để xác minh lại.' },
  'bi-khoa': { tone: 'error', text: 'Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ InterData.' },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const returnTo = safeReturnTo(sp.returnTo);
  const linkToken = sp.lienket && sp.lienket.length <= 200 ? sp.lienket : undefined;
  const user = await getSessionUser();
  if (user && !linkToken) redirect(playGap(user) ? '/xac-thuc-email' : returnTo);
  const notice = NOTICES[sp.loi ?? sp.thongbao ?? ''] ?? null;
  return (
    <>
      <h1 className="auth-title">Chào mừng trở lại!</h1>
      <p className="auth-sub">Đăng nhập để tiếp tục vượt ải và săn quà Giáng sinh.</p>
      <LoginForm
        captcha={captchaConfig()}
        googleEnabled={googleEnabled()}
        returnTo={returnTo}
        linkToken={linkToken}
        linkEmail={linkToken ? sp.email?.slice(0, 254) : undefined}
        notice={notice}
      />
      {devToolsEnabled() && mockAuthEnabled() && (
        <p className="auth-dev">
          <span className="dev-badge">DEV</span>{' '}
          <Link href={`/auth/mock?returnTo=${encodeURIComponent(returnTo)}`} prefetch={false}>Đăng nhập nhanh bằng tài khoản giả lập</Link>
        </p>
      )}
    </>
  );
}

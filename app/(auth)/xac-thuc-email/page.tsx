import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { VerifyAccountPanel } from '@/components/auth/RecoveryForms';
import { safeReturnTo } from '@/lib/auth/login';
import { getSessionUser, playGap, verificationGap } from '@/lib/auth/session';
import { devToolsEnabled, emailEnabled, getEnv, googleEnabled } from '@/lib/env';
import { captchaConfig } from '@/lib/security/captcha';

export const metadata: Metadata = { title: 'Xác minh tài khoản', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  'google-huy': 'Bạn đã hủy xác minh với Google. Bạn có thể thử lại bất cứ lúc nào.',
  google: 'Không xác minh được với Google. Vui lòng thử lại.',
  'google-da-lien-ket': 'Tài khoản Google này đã dùng để xác minh một tài khoản Game khác. Mỗi tài khoản Google chỉ xác minh được một tài khoản.',
  'google-email': 'Email của tài khoản Google này chưa được Google xác minh. Vui lòng dùng tài khoản Google khác.',
  'lien-ket': 'Liên kết xác minh không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.',
};

/**
 * Xác minh tài khoản (1 lần) — KHÔNG bắt buộc để chơi. Cần để mở kho quà, gửi yêu cầu dùng quà
 * và để lượt mời được tính. Cách xác minh: Google; thêm link email nếu máy chủ có cấu hình gửi mail.
 * (Đường dẫn giữ /xac-thuc-email để link cũ vẫn chạy.)
 */
export default async function VerifyAccountPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const returnTo = safeReturnTo(sp.returnTo ?? null);
  const user = await getSessionUser();
  if (!user) {
    // Link xác minh lỗi / đã dùng khi chưa đăng nhập → báo ở trang đăng nhập
    if (sp.loi === 'lien-ket') redirect('/dang-nhap?thongbao=lien-ket');
    redirect(`/dang-nhap?returnTo=${encodeURIComponent(`/xac-thuc-email?returnTo=${returnTo}`)}`);
  }
  const inactive = playGap(user);
  if (!inactive && !verificationGap(user)) redirect(returnTo);
  return (
    <>
      <h1 className="auth-title">Xác minh tài khoản</h1>
      <p className="auth-sub">Chỉ 1 lần. Bạn vẫn chơi và tích điểm bình thường khi chưa xác minh.</p>
      {inactive ? (
        <p className="auth-hint">
          {inactive.message}{' '}
          <a className="auth-link" href={getEnv().SUPPORT_URL} target="_blank" rel="noopener noreferrer">Liên hệ hỗ trợ</a>
        </p>
      ) : (
        <VerifyAccountPanel
          email={user.email ?? ''}
          returnTo={returnTo}
          googleEnabled={googleEnabled()}
          emailEnabled={emailEnabled() && !!user.email}
          captcha={captchaConfig()}
          error={sp.loi ? (ERRORS[sp.loi] ?? ERRORS.google!) : null}
        />
      )}
      {devToolsEnabled() && emailEnabled() && (
        <p className="auth-dev">
          <span className="dev-badge">DEV</span> <Link href="/dev#hop-thu" prefetch={false}>Mở hộp thư giả lập</Link>
        </p>
      )}
    </>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { ForgotForm } from '@/components/auth/RecoveryForms';
import { emailEnabled, getEnv, googleEnabled } from '@/lib/env';
import { captchaConfig } from '@/lib/security/captcha';

export const metadata: Metadata = { title: 'Quên mật khẩu', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function ForgotPage() {
  if (!emailEnabled()) {
    // Chưa có máy chủ gửi mail: hỗ trợ thủ công — nhân sự xác minh người yêu cầu rồi tạo link đặt lại trong trang quản trị
    return (
      <>
        <h1 className="auth-title">Quên mật khẩu?</h1>
        <p className="auth-sub">Liên hệ bộ phận hỗ trợ InterData để lấy lại quyền truy cập.</p>
        <div className="auth-form">
          <ol className="auth-steps">
            <li>Gửi yêu cầu tới bộ phận hỗ trợ, ghi rõ <b>email đã đăng ký tài khoản Game</b>.</li>
            <li>Nhân sự xác minh bạn là chủ tài khoản, rồi gửi cho bạn một liên kết đặt lại mật khẩu (dùng 1 lần, có thời hạn).</li>
            <li>Mở liên kết, đặt mật khẩu mới và đăng nhập lại.</li>
          </ol>
          <a href={getEnv().SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="btn btn-primary auth-submit">
            Liên hệ hỗ trợ InterData
          </a>
          {googleEnabled() && <p className="auth-hint">Nếu tài khoản dùng email Gmail, bạn có thể đăng nhập ngay bằng nút “Tiếp tục với Google”.</p>}
          <p className="auth-switch">
            Nhớ ra rồi? <Link href="/dang-nhap" className="auth-link">Đăng nhập</Link>
          </p>
        </div>
      </>
    );
  }
  return (
    <>
      <h1 className="auth-title">Quên mật khẩu?</h1>
      <p className="auth-sub">Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết để bạn đặt mật khẩu mới.</p>
      <ForgotForm captcha={captchaConfig()} />
    </>
  );
}

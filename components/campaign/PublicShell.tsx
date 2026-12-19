import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import { getSessionUser } from '@/lib/auth/session';
import { CAMPAIGN } from '@/lib/campaign/definition';
import { getEnv, showEnvBanner } from '@/lib/env';

/** Trang hỗ trợ công khai của InterData (dùng khi chưa cấu hình SUPPORT_URL) */
export const DEFAULT_SUPPORT_URL = 'https://support.interdata.vn/';

export function supportUrl(): string {
  return getEnv().SUPPORT_URL || DEFAULT_SUPPORT_URL;
}

function EnvBanner() {
  const env = getEnv();
  if (!showEnvBanner()) return null;
  return (
    <div className="pub-envbar">
      Môi trường {env.APP_ENV.toUpperCase()} — dữ liệu giả lập, không phát thưởng thật.
    </div>
  );
}

/** Đầu trang công khai. `loggedIn` quyết định nút chính: "Vào hành trình" hoặc "Đăng nhập". */
export function PublicHeader({ loggedIn, current }: { loggedIn: boolean; current?: 'home' | 'rules' | 'privacy' }) {
  return (
    <>
      <EnvBanner />
      <div className="pub-header-bar">
      <header className="pub-header">
        <Link href="/" aria-label={`Trang chủ ${CAMPAIGN.name}`} className="pub-header-logo">
          <Logo variant="color" height={40} />
        </Link>
        <nav className="pub-header-nav" aria-label="Điều hướng">
          <Link href="/rules" className={`pub-navlink${loggedIn ? '' : ' pub-navlink-wide'}`} aria-current={current === 'rules' ? 'page' : undefined}>Thể lệ</Link>
          {loggedIn ? (
            <Link href="/game" className="btn btn-primary pub-header-cta">Vào hành trình</Link>
          ) : (
            <>
              <Link href="/dang-nhap" className="pub-navlink">Đăng nhập</Link>
              <Link href="/dang-ky" className="btn btn-primary pub-header-cta">Đăng ký</Link>
            </>
          )}
        </nav>
      </header>
      </div>
    </>
  );
}

/** Chân trang công khai dùng chung: landing, thể lệ, quyền riêng tư. */
export function PublicFooter() {
  const support = supportUrl();
  return (
    <footer className="pub-footer">
      <div className="pub-footer-inner">
        <div className="pub-footer-brand">
          <Logo variant="color" height={22} />
          <p>{CAMPAIGN.name}</p>
        </div>
        <nav aria-label="Liên kết chương trình" className="pub-footer-links">
          <Link href="/rules">Thể lệ</Link>
          <Link href="/rules#dieu-kien">Điều kiện tham gia</Link>
          <Link href="/privacy">Quyền riêng tư</Link>
          <a href={support} target="_blank" rel="noopener noreferrer">Hỗ trợ</a>
        </nav>
        <p className="pub-footer-copy">© 2026 InterData.</p>
      </div>
    </footer>
  );
}

/** Khung trang công khai dạng tài liệu (thể lệ, quyền riêng tư) */
export async function PublicShell({ children, current }: { children: React.ReactNode; current?: 'rules' | 'privacy' }) {
  const user = await getSessionUser();
  return (
    <div className="pub-page">
      <PublicHeader loggedIn={!!user} current={current} />
      <main id="main" className="pub-doc-main">{children}</main>
      <PublicFooter />
    </div>
  );
}

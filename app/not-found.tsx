import Link from 'next/link';
import { Dato } from '@/components/brand/Dato';
import { Logo } from '@/components/brand/Logo';
import { PublicFooter } from '@/components/campaign/PublicShell';

export default function NotFound() {
  return (
    <div className="pub-page">
      <header className="pub-header">
        <Link href="/" aria-label="Trang chủ sự kiện" className="pub-header-logo">
          <Logo variant="white" height={28} />
        </Link>
      </header>
      <main id="main" className="pub-center">
        <Dato kind="surprised" pose="curious" size={170} label="DATO đang tìm trang" />
        <p className="pub-center-code">LỖI 404</p>
        <h1>Không tìm thấy trang</h1>
        <p>Đường truyền tới trang này không tồn tại hoặc đã bị ngắt.</p>
        <div className="pub-center-actions">
          <Link href="/" className="btn btn-primary">Về trang sự kiện</Link>
          <Link href="/rules" className="btn btn-secondary">Xem thể lệ</Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

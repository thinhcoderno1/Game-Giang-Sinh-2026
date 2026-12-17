'use client';
import Link from 'next/link';
import { Dato } from '@/components/brand/Dato';

export default function ErrorPage({ reset, error }: { reset: () => void; error: Error & { digest?: string } }) {
  return (
    <div className="pub-page">
      <main id="main" className="pub-center">
        <Dato kind="error" pose="sad" size={160} label="DATO báo lỗi hệ thống" />
        <p className="pub-center-code">HỆ THỐNG ĐANG BẬN</p>
        <h1>Có lỗi tạm thời</h1>
        <p>Tiến trình chơi của bạn đã được lưu trên máy chủ. Vui lòng thử lại sau ít phút.</p>
        {error.digest && <p className="font-mono text-xs text-fog">Mã lỗi: {error.digest}</p>}
        <div className="pub-center-actions">
          <button type="button" className="btn btn-primary" onClick={reset}>Thử lại</button>
          <Link href="/" className="btn btn-secondary">Trang chủ</Link>
        </div>
      </main>
    </div>
  );
}

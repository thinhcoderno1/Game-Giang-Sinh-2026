'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

const TABS = [
  { href: '/dang-nhap', label: 'Đăng nhập' },
  { href: '/dang-ky', label: 'Đăng ký' },
] as const;

/**
 * Khung thẻ tài khoản dùng chung. Layout giữ nguyên khi chuyển giữa Đăng nhập ↔ Đăng ký (điều hướng phía client,
 * không tải lại trang → nhạc nền không bị ngắt), thanh chọn trượt mượt và nội dung form hiện dần.
 */
export function AuthFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const tabIndex = TABS.findIndex((t) => t.href === path);
  return (
    <div className="auth-card">
      {tabIndex >= 0 && (
        <nav className="auth-tabs" aria-label="Chọn đăng nhập hoặc đăng ký" style={{ '--tab': tabIndex } as React.CSSProperties}>
          <span className="auth-tabs-thumb" aria-hidden />
          {TABS.map((t, i) => (
            <Link key={t.href} href={t.href} className="auth-tab" aria-current={i === tabIndex ? 'page' : undefined} scroll={false}>
              {t.label}
            </Link>
          ))}
        </nav>
      )}
      <div key={path} className="auth-pane">
        {children}
      </div>
    </div>
  );
}

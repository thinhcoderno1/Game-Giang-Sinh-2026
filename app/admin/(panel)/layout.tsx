import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Logo } from '@/components/brand/Logo';
import { getAdmin } from '@/lib/admin/auth';
import { ROLE_LABEL } from '@/lib/admin/rbac';
import { getEnv } from '@/lib/env';
import { LogoutButton } from '../_components/ActionForm';

const NAV = [
  ['/admin', 'Tổng quan'],
  ['/admin/players', 'Người chơi'],
  ['/admin/runs', 'Lượt chơi'],
  ['/admin/referrals', 'Referral'],
  ['/admin/rewards', 'Quà & tồn kho'],
  ['/admin/codes', 'Mã voucher'],
  ['/admin/redemptions', 'Đổi quà'],
  ['/admin/fraud', 'Gian lận'],
  ['/admin/audit', 'Audit log'],
  ['/admin/campaign', 'Chiến dịch'],
  ['/admin/export', 'Xuất CSV'],
] as const;

/** Mọi trang trong nhóm này yêu cầu phiên admin hợp lệ (role đọc từ DB). Không dựa vào URL bí mật. */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();
  if (!admin) redirect('/admin/login');
  const env = getEnv().APP_ENV;
  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-signal/15 pb-3">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="text-sm font-semibold text-mist">Quản trị</span>
          {env !== 'production' && <span className="dev-badge">Môi trường: {env}</span>}
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span>
            {admin.username} <span className="text-mist">• {ROLE_LABEL[admin.role]}</span>
          </span>
          <LogoutButton />
        </div>
      </header>
      <nav aria-label="Điều hướng quản trị" className="mb-6 flex flex-wrap gap-1">
        {NAV.map(([href, label]) => (
          <Link key={href} href={href} className="rounded-lg px-3 py-1.5 text-sm text-mist hover:bg-night-700 hover:text-snow">
            {label}
          </Link>
        ))}
      </nav>
      <main id="main">{children}</main>
    </div>
  );
}

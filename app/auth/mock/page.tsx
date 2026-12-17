import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MockLogin } from '@/components/dev/MockLogin';
import { devToolsEnabled, mockAuthEnabled } from '@/lib/env';
import { prisma } from '@/lib/db';

export const metadata: Metadata = { title: 'Đăng nhập nhanh (DEV)', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/** CHỈ development: chọn/tạo tài khoản giả lập để thử gameplay nhanh. Production trả 404. */
export default async function MockAuthPage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  if (!devToolsEnabled() || !mockAuthEnabled()) notFound();
  const { returnTo } = await searchParams;
  const accounts = await prisma.mockPortalAccount.findMany({ orderBy: { createdAt: 'asc' }, take: 50 });
  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <div className="mb-4 rounded-lg bg-noel-600 px-3 py-2 text-sm font-semibold">
        DEV — đăng nhập nhanh bằng tài khoản giả lập. Chỉ có khi phát triển; production không có trang này.
      </div>
      <h1 className="text-2xl font-extrabold">Chọn tài khoản giả lập</h1>
      <p className="mb-4 mt-1 text-sm text-mist">Bỏ qua bước email/mật khẩu để thử gameplay. Tài khoản “Đã xác thực” được coi như đã xác minh tài khoản.</p>
      <MockLogin returnTo={returnTo ?? '/game'} accounts={accounts.map((a) => ({ portalUserId: a.portalUserId, displayName: a.displayName, verified: a.verified && a.emailVerified, createdAt: a.createdAt.toISOString() }))} />
    </main>
  );
}

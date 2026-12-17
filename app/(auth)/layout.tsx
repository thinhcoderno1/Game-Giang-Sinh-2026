import type { Metadata } from 'next';
import { Gift } from 'lucide-react';
import { AuthFrame } from '@/components/auth/AuthFrame';
import { PublicFooter, PublicHeader } from '@/components/campaign/PublicShell';
import { CAMPAIGN } from '@/lib/campaign/definition';
import { getSessionUser } from '@/lib/auth/session';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Khung trang tài khoản Game (đăng nhập, đăng ký, quên/đặt lại mật khẩu, xác thực email) */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return (
    <div className="pub-page">
      <PublicHeader loggedIn={!!user} />
      <main id="main" className="auth-main">
        <p className="eyebrow auth-eyebrow">
          <Gift size={16} aria-hidden /> {CAMPAIGN.name}
        </p>
        <AuthFrame>{children}</AuthFrame>
        <p className="auth-foot">Tài khoản Game độc lập với Portal InterData — game không bao giờ hỏi mật khẩu Portal.</p>
      </main>
      <PublicFooter />
    </div>
  );
}

import Link from 'next/link';
import { Gift, Map as MapIcon, ScrollText, Star, Ticket, Users } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { SoundToggle } from '@/components/ui/SoundToggle';
import { Snow } from '@/components/ui/Snow';
import { POINTS } from '@/lib/campaign/definition';
import { devToolsEnabled, getEnv, showEnvBanner } from '@/lib/env';
import { LogoutButton } from './LogoutButton';

type NavKey = 'game' | 'rewards' | 'invite' | 'rules';

const NAV = [
  { key: 'game', href: '/game', label: 'Hành trình', short: 'Hành trình', icon: MapIcon },
  { key: 'rewards', href: '/rewards', label: 'Kho quà của tôi', short: 'Kho quà', icon: Gift },
  { key: 'invite', href: '/invite', label: 'Mời bạn', short: 'Mời bạn', icon: Users },
  { key: 'rules', href: '/rules', label: 'Thể lệ', short: 'Thể lệ', icon: ScrollText },
] as const;

/**
 * Khung game sau đăng nhập: thanh HUD trên cùng (logo InterData bản trắng, điểm/lượt, âm thanh, đăng xuất),
 * điều hướng chính trên desktop và thanh điều hướng dưới trên mobile.
 */
export function AppShell({
  children,
  userName,
  active,
  hud,
  compact = false,
}: {
  children: React.ReactNode;
  userName?: string;
  active?: NavKey;
  /** Chip HUD: điểm lượt hiện tại (null = chưa có lượt) và số lượt còn lại */
  hud?: { score: number | null; runsAvailable: number };
  /** Màn chơi: ẩn footer để dành chỗ cho bảng */
  compact?: boolean;
}) {
  const env = getEnv();
  return (
    <div className="g-shell relative flex min-h-dvh flex-col">
      <Snow density={compact ? 0.3 : 0.6} />
      {showEnvBanner() && (
        <div className="relative z-20 bg-noel-600 px-3 py-1 text-center text-xs font-semibold">
          Môi trường {env.APP_ENV.toUpperCase()} — dữ liệu & tài khoản giả lập, không phát thưởng thật.
          {devToolsEnabled() && (
            <Link href="/dev" className="ml-2 underline">
              Công cụ dev
            </Link>
          )}
        </div>
      )}
      <header className="g-topbar sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-1.5 px-2.5 sm:gap-3 sm:px-5">
          <Link href="/game" aria-label="Về bản đồ hành trình" className="flex shrink-0 items-center gap-2.5">
            <Logo variant="color" height={32} />
            <span className="g-topbar-tag hidden xl:inline-flex">Christmas Quest</span>
          </Link>
          <nav aria-label="Điều hướng game" className="ml-4 hidden items-center gap-1 lg:flex">
            {NAV.map((n) => (
              <Link key={n.key} href={n.href} aria-current={active === n.key ? 'page' : undefined} className="g-navlink">
                <n.icon size={16} aria-hidden /> {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
            {hud && (
              <div className="flex items-center gap-1 sm:gap-1.5" aria-label="Chỉ số người chơi">
                <span className="g-chip g-chip--gold" title="Điểm lượt hiện tại">
                  <Star size={14} aria-hidden />
                  <span className="tabular-nums">{hud.score ?? 0}</span>
                  <span className="hidden text-[11px] opacity-70 sm:inline">/{POINTS.maxPerRun}</span>
                  <span className="sr-only">điểm lượt hiện tại</span>
                </span>
                <span className="g-chip" title="Lượt chơi còn lại">
                  <Ticket size={14} aria-hidden />
                  <span className="tabular-nums">{hud.runsAvailable}</span>
                  <span className="sr-only">lượt chơi còn lại</span>
                </span>
              </div>
            )}
            {userName && (
              <span className="hidden max-w-[140px] truncate text-sm text-mist 2xl:inline" title={userName}>
                {userName}
              </span>
            )}
            <SoundToggle />
            {userName && <LogoutButton />}
          </div>
        </div>
      </header>
      <main id="main" className="relative mx-auto w-full max-w-6xl flex-1 px-3 pb-28 pt-4 sm:px-5 sm:pt-6 lg:pb-12">
        {children}
      </main>
      <nav aria-label="Điều hướng nhanh" className="g-bottomnav fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 lg:hidden">
        {NAV.map((n) => (
          <Link key={n.key} href={n.href} aria-current={active === n.key ? 'page' : undefined} className="g-bottomnav-item">
            <n.icon size={20} aria-hidden /> {n.short}
          </Link>
        ))}
      </nav>
      {!compact && (
        <footer className="relative z-10 hidden border-t border-signal/10 py-5 text-center text-xs text-fog lg:block">
          © 2026 InterData · <Link href="/rules" className="underline">Thể lệ</Link> · <Link href="/privacy" className="underline">Quyền riêng tư</Link> ·{' '}
          <a href="https://support.interdata.vn/" className="underline" target="_blank" rel="noopener noreferrer">
            Hỗ trợ InterData
          </a>
        </footer>
      )}
    </div>
  );
}

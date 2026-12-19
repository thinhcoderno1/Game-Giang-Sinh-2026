import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, Map as MapIcon } from 'lucide-react';
import { AppShell } from '@/components/campaign/AppShell';
import { TreasureClient } from '@/components/campaign/TreasureClient';
import { verificationGap } from '@/lib/auth/session';
import { POINTS, TIER_LABEL, type Tier } from '@/lib/campaign/definition';
import { formatDateTimeVi } from '@/lib/campaign/time';
import { displayNameOf } from '@/lib/services/dashboard';
import { treasureInfo } from '@/lib/services/rewards';
import { AppError } from '@/lib/server/errors';
import { getNow } from '@/lib/server/clock';
import { pagePlayer } from '@/lib/server/page-auth';
import { uuid } from '@/lib/server/validation';

export const metadata: Metadata = { title: 'Kho quà cuối', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const pct = (x: number) => `${(x * 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`;
const TIER_CLASS: Record<string, string> = { LEGENDARY: 'text-quest-amber', EPIC: 'text-noel-600', RARE: 'text-brand-600', COMMON: 'text-quest-muted' };

export default async function TreasurePage({ params }: { params: Promise<{ runId: string }> }) {
  const p = uuid.safeParse((await params).runId);
  if (!p.success) notFound();
  const user = await pagePlayer(`/game/${p.data}/treasure`);
  let info;
  try {
    info = await treasureInfo(user, p.data, await getNow());
  } catch (e) {
    if (e instanceof AppError && e.code === 'NOT_FOUND') notFound();
    throw e;
  }
  return (
    <AppShell userName={displayNameOf(user)} active="game">
      <nav aria-label="Vị trí" className="mb-3 flex items-center gap-1 text-sm text-quest-muted">
        <Link href="/game" className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 hover:text-quest-ink">
          <MapIcon size={16} aria-hidden /> Hành trình
        </Link>
        <ChevronRight size={14} aria-hidden className="text-quest-muted" />
        <span aria-current="page" className="font-semibold text-quest-ink">Kho quà cuối</span>
      </nav>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-6">
        <section className="g-vault-stage rack p-5 sm:p-6">
          <p className="rack-label">Kho quà Giáng sinh</p>
          <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{info.claimed ? 'Phần quà của lượt này' : 'Mạng lưới đã khôi phục — mở kho quà!'}</h1>
          <p className="mt-1 text-sm text-quest-muted">
            Điểm lượt: <b className="text-quest-ink">{info.score}</b>/{POINTS.maxPerRun} · {info.challengesCompleted}/{POINTS.totalChallenges} màn. Mỗi lượt đủ điều kiện nhận đúng 1 phần quà; kết quả do máy chủ xác định.
          </p>
          <TreasureClient runId={p.data} eligible={info.eligible} underReview={info.underReview} claimed={info.claimed} score={info.score} challengesCompleted={info.challengesCompleted} needsVerify={!!verificationGap(user)} />
        </section>
        <section className="rack p-5" aria-labelledby="prize-table">
          <p className="rack-label">Minh bạch</p>
          <h2 id="prize-table" className="mt-1 text-lg font-bold">Bảng quà và xác suất</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[340px] text-left text-sm">
              <thead className="text-xs text-quest-muted">
                <tr>
                  <th className="py-1.5">Quà</th>
                  <th>Loại</th>
                  <th>Ban đầu</th>
                  <th>Hiện tại</th>
                </tr>
              </thead>
              <tbody>
                {info.prizes.map((z) => (
                  <tr key={z.code} className="border-t border-quest-line">
                    <td className="py-2 pr-2">
                      <span className="block">{z.name}</span>
                      <span className={`text-[11px] font-semibold ${TIER_CLASS[z.tier] ?? 'text-quest-muted'}`}>{TIER_LABEL[z.tier as Tier] ?? z.tier}</span>
                    </td>
                    <td>{!z.limited ? 'Không giới hạn' : z.soldOut ? 'Đã hết' : 'Số lượng có hạn'}</td>
                    <td className="tabular-nums">{pct(z.baseProbability)}</td>
                    <td className="tabular-nums">{pct(z.currentProbability)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-quest-muted">
            Dữ liệu tại {formatDateTimeVi(new Date(info.dataAt))}; có thể thay đổi khi người chơi khác nhận quà. Khi một quà giới hạn hết suất
            {info.accountHasFree ? ' (hoặc tài khoản đã nhận 1 quà FREE)' : ''}, phần xác suất đó chuyển sang các quà không giới hạn theo tỷ lệ gốc; các quà hiếm khác giữ nguyên xác suất.
          </p>
        </section>
      </div>
    </AppShell>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, Map as MapIcon } from 'lucide-react';
import { AppShell } from '@/components/campaign/AppShell';
import { TreasureClient } from '@/components/campaign/TreasureClient';
import { verificationGap } from '@/lib/auth/session';
import { POINTS } from '@/lib/campaign/definition';
import { displayNameOf } from '@/lib/services/dashboard';
import { treasureInfo } from '@/lib/services/rewards';
import { AppError } from '@/lib/server/errors';
import { getNow } from '@/lib/server/clock';
import { pagePlayer } from '@/lib/server/page-auth';
import { uuid } from '@/lib/server/validation';

export const metadata: Metadata = { title: 'Kho quà cuối', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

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
      <section className="g-vault-stage rack p-5 sm:p-6">
        <p className="rack-label">Kho quà Giáng sinh</p>
        <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{info.claimed ? 'Phần quà của lượt này' : 'Mạng lưới đã khôi phục — mở kho quà!'}</h1>
        <p className="mt-1 text-sm text-quest-muted">
          Điểm lượt: <b className="text-quest-ink">{info.score}</b>/{POINTS.maxPerRun} · {info.challengesCompleted}/{POINTS.totalChallenges} màn.
        </p>
        <TreasureClient runId={p.data} eligible={info.eligible} underReview={info.underReview} claimed={info.claimed} score={info.score} challengesCompleted={info.challengesCompleted} needsVerify={!!verificationGap(user)} />
      </section>
    </AppShell>
  );
}

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppShell } from '@/components/campaign/AppShell';
import { ChallengePlayer } from '@/components/game/ChallengePlayer';
import { devToolsEnabled } from '@/lib/env';
import { displayNameOf } from '@/lib/services/dashboard';
import { pagePlayer } from '@/lib/server/page-auth';
import { runStageParams } from '@/lib/server/validation';

export const metadata: Metadata = { title: 'Thử thách', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/** Màn chơi một minigame (V2). Server chỉ kiểm tra đăng nhập; quyền chơi + puzzle do API start quyết định. */
export default async function ChallengePage({ params }: { params: Promise<{ runId: string; level: string; stage: string }> }) {
  const parsed = runStageParams.safeParse(await params);
  if (!parsed.success) notFound();
  const { runId, level, stage } = parsed.data;
  const user = await pagePlayer(`/game/${runId}/${level}/${stage}`);
  return (
    <AppShell userName={displayNameOf(user)} active="game" compact>
      {/* key: chuyển minigame (cùng route) phải tạo lại toàn bộ state của người chơi */}
      <ChallengePlayer key={`${runId}:${level}:${stage}`} runId={runId} level={level} stage={stage} devTools={devToolsEnabled()} />
    </AppShell>
  );
}

import type { Metadata } from 'next';
import { AppShell } from '@/components/campaign/AppShell';
import { GameHome } from '@/components/campaign/GameHome';
import { FINAL_REWARDS } from '@/lib/campaign/final-rewards';
import { getDashboard } from '@/lib/services/dashboard';
import { getNow } from '@/lib/server/clock';
import { pagePlayer } from '@/lib/server/page-auth';

export const metadata: Metadata = { title: 'Hành trình của tôi', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/** Bản đồ hành trình V2 (8 màn, mỗi màn 1 minigame). Đọc dashboard KHÔNG tiêu lượt chơi. */
export default async function GamePage() {
  const user = await pagePlayer('/game');
  const d = await getDashboard(user, await getNow());
  return (
    <AppShell className="g-shell--christmas" userName={d.user.displayName} active="game" hud={{ score: d.currentRun?.score ?? null, runsAvailable: d.runs.available }}>
      <GameHome d={d} finalPrizeNames={FINAL_REWARDS.map((reward) => reward.name)} />
    </AppShell>
  );
}

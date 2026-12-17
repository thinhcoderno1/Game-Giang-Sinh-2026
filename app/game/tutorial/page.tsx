import type { Metadata } from 'next';
import { AppShell } from '@/components/campaign/AppShell';
import { Onboarding } from '@/components/campaign/Onboarding';
import { displayNameOf } from '@/lib/services/dashboard';
import { pagePlayer } from '@/lib/server/page-auth';

export const metadata: Metadata = { title: 'Hướng dẫn cùng DATO', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/** Xem lại hướng dẫn cùng DATO — chỉ đọc, KHÔNG tiêu lượt chơi, không gọi API ghi. */
export default async function TutorialPage() {
  const user = await pagePlayer('/game/tutorial');
  return (
    <AppShell userName={displayNameOf(user)} active="game">
      <h1 className="sr-only">Hướng dẫn chơi</h1>
      <div className="mx-auto max-w-4xl">
        <Onboarding mode="review" />
      </div>
    </AppShell>
  );
}

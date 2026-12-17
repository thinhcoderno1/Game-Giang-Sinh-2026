import { requirePlayer } from '@/lib/auth/session';
import { getCampaign } from '@/lib/campaign/service';
import { ensureParticipant } from '@/lib/services/participants';
import { referralSummary } from '@/lib/services/referrals';
import { enforce } from '@/lib/security/rate-limit';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requirePlayer();
    enforce('read', user.id);
    const p = await ensureParticipant(await getCampaign(), user, await getNow());
    return ok(await referralSummary(user, p.referralCode));
  } catch (e) {
    return fail(e);
  }
}

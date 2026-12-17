import { requirePlayer } from '@/lib/auth/session';
import { getDashboard } from '@/lib/services/dashboard';
import { enforce } from '@/lib/security/rate-limit';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requirePlayer();
    enforce('read', user.id);
    return ok(await getDashboard(user, await getNow()));
  } catch (e) {
    return fail(e);
  }
}

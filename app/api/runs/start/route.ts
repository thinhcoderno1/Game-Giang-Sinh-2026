import { requirePlayer } from '@/lib/auth/session';
import { startRun } from '@/lib/services/runs';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';

export async function POST() {
  try {
    await assertCsrf();
    const user = await requirePlayer();
    enforce('runStart', user.id, (await getRequestMeta()).ipHash);
    return ok(await startRun(user, await getNow()));
  } catch (e) {
    return fail(e);
  }
}

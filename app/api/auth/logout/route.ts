import { destroySession } from '@/lib/auth/session';
import { assertCsrf } from '@/lib/security/csrf';
import { fail, ok } from '@/lib/server/http';

export async function POST() {
  try {
    await assertCsrf();
    await destroySession();
    return ok({ loggedOut: true });
  } catch (e) {
    return fail(e);
  }
}

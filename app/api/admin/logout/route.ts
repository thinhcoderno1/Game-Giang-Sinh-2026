import { destroyAdminSession } from '@/lib/admin/auth';
import { assertCsrf } from '@/lib/security/csrf';
import { fail, ok } from '@/lib/server/http';

export async function POST() {
  try {
    await assertCsrf();
    await destroyAdminSession();
    return ok({ loggedOut: true });
  } catch (e) {
    return fail(e);
  }
}

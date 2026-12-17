import { getSessionUser, playGap, verificationGap } from '@/lib/auth/session';
import { displayNameOf } from '@/lib/services/dashboard';
import { fail, ok } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const u = await getSessionUser();
    if (!u) return ok({ authenticated: false });
    return ok({ authenticated: true, displayName: displayNameOf(u), verified: !playGap(u), identityVerified: !verificationGap(u) });
  } catch (e) {
    return fail(e);
  }
}

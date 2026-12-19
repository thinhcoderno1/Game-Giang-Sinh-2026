import { requireVerifiedUser } from '@/lib/auth/session';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';
import { uuid } from '@/lib/server/validation';
import { emailRewardVoucher } from '@/lib/services/reward-email';

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await assertCsrf();
    const id = uuid.parse((await ctx.params).id);
    const user = await requireVerifiedUser();
    enforce('redeem', user.id);
    return ok(await emailRewardVoucher(user, id, await getNow()));
  } catch (error) {
    return fail(error);
  }
}

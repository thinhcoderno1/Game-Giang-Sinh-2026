import { z } from 'zod';
import { getCurrentSession, requireUser } from '@/lib/auth/session';
import { assertDevTools, forcedClaim, makeEligibleRun, resetTestData, setCampaignState, setClock, setInventory, simulateReferrals, skipTo } from '@/lib/dev/tools';
import { assertCsrf } from '@/lib/security/csrf';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';
import { readJson, uuid } from '@/lib/server/validation';

const body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('clock'), fixedNow: z.string().max(40).nullable().optional(), offsetMs: z.number().int().min(-1e10).max(1e10).optional() }).strict(),
  z.object({ action: z.literal('campaignState'), state: z.enum(['ACTIVE', 'PAUSED']) }).strict(),
  z.object({ action: z.literal('inventory'), code: z.string().max(40), remaining: z.union([z.number().int().min(0).max(1000), z.literal('full')]) }).strict(),
  z.object({ action: z.literal('referrals'), count: z.number().int().min(1).max(30), completeLevel1: z.boolean() }).strict(),
  z.object({ action: z.literal('eligibleRun') }).strict(),
  z.object({ action: z.literal('skipTo'), level: z.number().int().min(1).max(8), stage: z.number().int().min(1).max(3) }).strict(),
  z.object({ action: z.literal('forcedClaim'), runId: uuid, code: z.string().max(40) }).strict(),
  z.object({ action: z.literal('reset'), confirm: z.literal('RESET') }).strict(),
]);

/** CHỈ development: công cụ giả lập. Production/staging → 404 (assertDevTools). */
export async function POST(req: Request) {
  try {
    assertDevTools();
    await assertCsrf();
    const b = body.parse(await readJson(req));
    switch (b.action) {
      case 'clock':
        await setClock(b);
        return ok({ now: (await getNow()).toISOString() });
      case 'campaignState':
        await setCampaignState(b.state);
        return ok({});
      case 'inventory':
        await setInventory(b.code, b.remaining);
        return ok({});
      case 'reset':
        await resetTestData();
        return ok({});
      default: {
        const user = await requireUser();
        const now = await getNow();
        if (b.action === 'referrals') return ok(await simulateReferrals(user, b.count, b.completeLevel1, now));
        if (b.action === 'eligibleRun') return ok({ runId: await makeEligibleRun(user, now) });
        if (b.action === 'skipTo') return ok({ runId: await skipTo(user, b.level, b.stage, now) });
        // Dùng phiên hiện tại: CAPTCHA có điều kiện vẫn áp dụng như người chơi thật (không bỏ qua chống gian lận)
        return ok(await forcedClaim(user, b.runId, b.code, now, await getCurrentSession()));
      }
    }
  } catch (e) {
    return fail(e);
  }
}

import 'server-only';
import type { User } from '@/lib/generated/prisma/client';
import { REFERRAL } from '@/lib/campaign/definition';
import { assertAccepting, getCampaign } from '@/lib/campaign/service';
import { audit, track } from '@/lib/server/audit';
import { AppError } from '@/lib/server/errors';
import { lockParticipant, withTx } from '@/lib/server/tx';
import { playGap } from '@/lib/auth/session';
import { ensureParticipant } from './participants';
import { OPEN_RUN_STATUSES } from './run-eval';

/**
 * Dùng một lượt AVAILABLE để bắt đầu hành trình 8 màn × 1 minigame. Chỉ gọi khi người chơi CHỦ ĐỘNG bấm bắt đầu (không tự tiêu lượt khi đăng nhập/xem hướng dẫn).
 * Tối đa 1 lượt đang chơi/chưa nhận quà cuối (khóa hàng + partial unique index) — RUN-01.
 * Bấm nhiều lần/đồng thời → trả về lượt đang mở, không tiêu thêm lượt.
 */
export async function startRun(user: User, now: Date): Promise<{ runId: string; runNumber: number; alreadyActive: boolean }> {
  const campaign = await getCampaign();
  assertAccepting(campaign, now);
  const gap = playGap(user);
  if (gap) throw new AppError(gap.code, gap.message);
  await ensureParticipant(campaign, user, now);

  return withTx(async (tx) => {
    const fresh = await tx.campaign.findUniqueOrThrow({ where: { id: campaign.id } });
    assertAccepting(fresh, now);
    const p = await lockParticipant(tx, campaign.id, user.id);
    if (!p) throw new AppError('AUTH_REQUIRED', 'Vui lòng đăng nhập lại.');
    if (p.status === 'BLOCKED') throw new AppError('ACCOUNT_BLOCKED', 'Tài khoản đang bị tạm khóa tham gia.');

    const open = await tx.gameRun.findFirst({ where: { campaignId: campaign.id, userId: user.id, status: { in: [...OPEN_RUN_STATUSES] } } });
    if (open) return { runId: open.id, runNumber: open.runNumber, alreadyActive: true };

    const used = await tx.gameRun.count({ where: { campaignId: campaign.id, userId: user.id } });
    if (used >= REFERRAL.maxRuns) {
      throw new AppError('NO_RUN_AVAILABLE', `Bạn đã dùng hết ${REFERRAL.maxRuns} lượt chơi của chương trình.`);
    }
    const grant = await tx.runGrant.findFirst({
      where: { campaignId: campaign.id, userId: user.id, run: null },
      orderBy: [{ source: 'asc' }, { batch: 'asc' }],
    });
    if (!grant) throw new AppError('NO_RUN_AVAILABLE', `Bạn đã dùng hết lượt chơi hiện có. Mời ${REFERRAL.perExtraRun} bạn hợp lệ để nhận thêm 1 lượt.`);
    const runNumber = used + 1;
    const run = await tx.gameRun.create({ data: { campaignId: campaign.id, userId: user.id, grantId: grant.id, runNumber } });
    await audit(tx, { actorType: 'USER', actorId: user.id, action: 'RUN_STARTED', entityType: 'run', entityId: run.id, after: { runNumber, grant: `${grant.source}:${grant.batch}` } });
    await track(tx, 'run_started', run.id, user.id, { runNumber });
    return { runId: run.id, runNumber, alreadyActive: false };
  });
}

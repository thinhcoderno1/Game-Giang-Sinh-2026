import 'server-only';
import type { Campaign } from '@/lib/generated/prisma/client';
import { prisma, type Tx } from '@/lib/db';
import { getEnv } from '@/lib/env';
import { AppError } from '@/lib/server/errors';
import { formatDateTimeVi, windowPhase, type CampaignWindow, type WindowPhase } from './time';

export function windowOf(c: Campaign): CampaignWindow {
  return { startAt: c.startAt, endAt: c.endAt, redeemUntil: c.redeemUntil };
}

export async function getCampaign(db: Tx | typeof prisma = prisma): Promise<Campaign> {
  const c = await db.campaign.findUnique({ where: { slug: getEnv().CAMPAIGN_SLUG } });
  if (!c) throw new AppError('CAMPAIGN_NOT_ACTIVE', 'Chương trình chưa được cấu hình.', { status: 503 });
  return c;
}

export interface CampaignStatus {
  phase: WindowPhase;
  state: Campaign['state'];
  /** Có nhận thao tác mới (chơi, nhận quà) không */
  accepting: boolean;
  reason: string | null;
}

export function campaignStatus(c: Campaign, now: Date): CampaignStatus {
  const phase = windowPhase(now, windowOf(c));
  let reason: string | null = null;
  if (c.state === 'PAUSED') reason = c.publicNotice ?? 'Chương trình đang tạm dừng để kiểm tra hệ thống.';
  else if (c.state === 'DRAFT' || c.state === 'APPROVED') reason = 'Chương trình chưa chính thức mở.';
  else if (c.state === 'ENDED' || phase === 'ENDED') reason = 'Chương trình đã kết thúc.';
  else if (phase === 'NOT_STARTED') reason = `Chương trình bắt đầu lúc ${formatDateTimeVi(c.startAt)}.`;
  return { phase, state: c.state, accepting: c.state === 'ACTIVE' && phase === 'ACTIVE', reason };
}

/** Kiểm tra thời gian sự kiện phía server (DATE-02). Gọi lại bên trong transaction với campaign mới đọc. */
export function assertAccepting(c: Campaign, now: Date): void {
  const s = campaignStatus(c, now);
  if (s.accepting) return;
  if (c.state === 'PAUSED') throw new AppError('CAMPAIGN_PAUSED', s.reason!, { status: 503, retryable: true });
  if (c.state === 'ENDED' || s.phase === 'ENDED') throw new AppError('CAMPAIGN_ENDED', 'Chương trình đã kết thúc.');
  if (s.phase === 'NOT_STARTED') throw new AppError('CAMPAIGN_NOT_STARTED', s.reason!);
  throw new AppError('CAMPAIGN_NOT_ACTIVE', s.reason ?? 'Chương trình chưa mở.');
}

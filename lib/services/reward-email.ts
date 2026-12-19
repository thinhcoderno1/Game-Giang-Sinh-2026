import 'server-only';
import { verificationGap } from '@/lib/auth/session';
import { getCampaign } from '@/lib/campaign/service';
import { prisma } from '@/lib/db';
import { rewardVoucherMail, sendMail } from '@/lib/email';
import { emailEnabled } from '@/lib/env';
import type { User } from '@/lib/generated/prisma/client';
import { audit } from '@/lib/server/audit';
import { AppError } from '@/lib/server/errors';
import { lockParticipant, withTx } from '@/lib/server/tx';
import { asCodeMode, assignUniqueCode, legacyVoucher } from './reward-codes';

const SEND_RESERVATION_MS = 2 * 60_000;

/** Gửi voucher sau khi chủ quà yêu cầu. Giữ trạng thái gửi tách khỏi trạng thái sử dụng trên Portal. */
export async function emailRewardVoucher(user: User, grantId: string, now: Date, deliver = sendMail): Promise<{ sentAt: string }> {
  const campaign = await getCampaign();
  const reservation = await withTx(async (tx) => {
    const participant = await lockParticipant(tx, campaign.id, user.id);
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM reward_grants
      WHERE id = ${grantId}::uuid AND user_id = ${user.id}::uuid AND campaign_id = ${campaign.id}::uuid FOR UPDATE`;
    if (!locked.length) throw new AppError('NOT_FOUND', 'Không tìm thấy phần quà.');
    const grant = await tx.rewardGrant.findUniqueOrThrow({ where: { id: grantId }, include: { definition: true, redemption: { select: { state: true } } } });
    if (grant.voucherEmailSentAt) return { sentAt: grant.voucherEmailSentAt } as const;
    if (campaign.state === 'PAUSED') throw new AppError('CAMPAIGN_PAUSED', campaign.publicNotice ?? 'Chương trình đang tạm dừng.', { status: 503, retryable: true });
    if (grant.expiresAt <= now) throw new AppError('REWARD_EXPIRED', 'Phần quà đã hết hạn sử dụng.');
    if ((participant && participant.status !== 'ACTIVE') || grant.status === 'REVIEW') {
      throw new AppError('REVIEW_REQUIRED', 'Quà sẽ sẵn sàng nhận sau khi InterData hoàn tất kiểm tra tài khoản.');
    }
    const mode = asCodeMode(grant.definition.codeMode);
    const previouslyIssued = legacyVoucher(grant);
    if (grant.definition.kind === 'ACCESS' || (!previouslyIssued && (grant.status !== 'AVAILABLE' || mode === 'NONE'))) {
      throw new AppError('REWARD_NOT_REDEEMABLE', 'Phần quà này chưa thể nhận qua email.');
    }
    const recipient = await tx.user.findUniqueOrThrow({ where: { id: user.id }, select: { email: true, verifiedAt: true, emailVerifiedAt: true, accountStatus: true } });
    if (recipient.accountStatus !== 'ACTIVE') throw new AppError('ACCOUNT_BLOCKED', 'Tài khoản không thể nhận quà.');
    const gap = verificationGap(recipient);
    if (gap) throw new AppError(gap.code, gap.message);
    if (!recipient.email) throw new AppError('EMAIL_NOT_VERIFIED', 'Tài khoản chưa có email đăng ký để nhận voucher.');
    if (!emailEnabled()) throw new AppError('INTEGRATION_UNAVAILABLE', 'Gửi voucher qua email chưa sẵn sàng. Vui lòng quay lại sau.', { retryable: true });

    // Dùng giờ hệ thống để khóa gửi, độc lập với đồng hồ giả lập của sự kiện.
    const startedAt = new Date();
    if (grant.voucherEmailStartedAt && startedAt.getTime() - grant.voucherEmailStartedAt.getTime() < SEND_RESERVATION_MS) {
      throw new AppError('CONFLICT', 'Voucher đang được gửi. Vui lòng kiểm tra hộp thư hoặc thử lại sau.', { retryable: true });
    }
    const code = previouslyIssued ?? (mode === 'SHARED'
      ? (await tx.rewardCode.findFirst({ where: { campaignId: campaign.id, rewardCode: grant.definition.code, mode: 'SHARED' }, select: { code: true } }))?.code
      : grant.voucherCode ?? await assignUniqueCode(tx, campaign.id, grant.definition.code, grant.id));
    if (!code) throw new AppError('REWARD_NOT_REDEEMABLE', 'InterData đang chuẩn bị voucher. Hãy quay lại Kho quà để nhận khi mã đã sẵn sàng.', { retryable: true });
    await tx.rewardGrant.update({ where: { id: grant.id }, data: { voucherEmailStartedAt: startedAt } });
    return { startedAt, mail: rewardVoucherMail(recipient.email, { ...grant.definition, expiresAt: grant.expiresAt }, code) } as const;
  });
  if ('sentAt' in reservation && reservation.sentAt) return { sentAt: reservation.sentAt.toISOString() };

  const where = { id: grantId, voucherEmailStartedAt: reservation.startedAt, voucherEmailSentAt: null };
  try {
    await deliver(reservation.mail);
  } catch {
    await prisma.rewardGrant.updateMany({ where, data: { voucherEmailStartedAt: null } });
    throw new AppError('INTEGRATION_UNAVAILABLE', 'Chưa gửi được voucher qua email. Quà vẫn được lưu, bạn có thể thử lại.', { retryable: true });
  }

  const sentAt = new Date();
  await withTx(async (tx) => {
    const updated = await tx.rewardGrant.updateMany({ where, data: { voucherEmailStartedAt: null, voucherEmailSentAt: sentAt } });
    if (updated.count) {
      await audit(tx, { actorType: 'USER', actorId: user.id, action: 'REWARD_VOUCHER_EMAILED', entityType: 'reward_grant', entityId: grantId });
    }
  });
  return { sentAt: sentAt.toISOString() };
}

import 'server-only';
import { prisma, type Tx } from '@/lib/db';

/**
 * Mã voucher (cấu hình v3, quyết định người quản lý 17/12/2026):
 * - SHARED (quà giảm ≤50%): một mã chung cho mỗi quà, ai trúng quà đó cũng nhận cùng mã.
 * - UNIQUE (quà giảm ≥60% và FREE): mỗi lượt trúng nhận một mã lấy từ kho mã Admin nạp sẵn.
 *   Gán trong transaction cấp quà; ràng buộc unique `assigned_grant_id` + `FOR UPDATE SKIP LOCKED`
 *   bảo đảm một mã không bao giờ thuộc về hai người.
 * Giá trị mã chỉ dùng để gửi tới email đăng ký đã xác minh và không được ghi vào audit/log.
 */
export type CodeMode = 'SHARED' | 'UNIQUE' | 'NONE';

export function asCodeMode(v: string | null | undefined): CodeMode {
  return v === 'SHARED' || v === 'UNIQUE' ? v : 'NONE';
}

/** Bảo toàn mã đã cấp thủ công cho các yêu cầu hoàn tất trước khi chuyển sang email. */
export function legacyVoucher(grant: { status: string; voucherCode: string | null; redemption: { state: string } | null }): string | null {
  return grant.status === 'REDEEMED' && grant.redemption?.state === 'REDEEMED' ? grant.voucherCode : null;
}

/** Lấy 1 mã riêng còn trống và gán cho quà; trả null nếu kho mã đã hết (quà vẫn được cấp, mã bổ sung sau). */
export async function assignUniqueCode(tx: Tx, campaignId: string, rewardCode: string, grantId: string): Promise<string | null> {
  const rows = await tx.$queryRaw<{ code: string }[]>`
    UPDATE reward_codes SET assigned_grant_id = ${grantId}::uuid, assigned_at = now()
    WHERE id = (
      SELECT id FROM reward_codes
      WHERE campaign_id = ${campaignId}::uuid AND reward_code = ${rewardCode} AND mode = 'UNIQUE' AND assigned_grant_id IS NULL
      ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    RETURNING code`;
  const code = rows[0]?.code ?? null;
  if (code) await tx.rewardGrant.update({ where: { id: grantId }, data: { voucherCode: code } });
  return code;
}

/** Mã chung hiện hành theo từng quà */
export async function sharedCodes(db: Tx | typeof prisma, campaignId: string): Promise<Map<string, string>> {
  const rows = await db.rewardCode.findMany({ where: { campaignId, mode: 'SHARED' }, select: { rewardCode: true, code: true } });
  return new Map(rows.map((r) => [r.rewardCode, r.code]));
}

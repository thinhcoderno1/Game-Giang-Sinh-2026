import 'server-only';
import { prisma, type Tx } from '@/lib/db';
import { AppError } from './errors';

function isRetryable(err: unknown): boolean {
  const e = err as { code?: string; message?: string; cause?: { code?: string } };
  const code = e?.code ?? e?.cause?.code;
  return code === 'P2034' || code === '40001' || code === '40P01' || /deadlock|could not serialize/i.test(e?.message ?? '');
}

/**
 * Transaction có retry giới hạn cho xung đột khóa (deadlock/serialization).
 * Lỗi trước commit → không có thay đổi nào được ghi; client có thể thử lại an toàn (PRIZE-08).
 */
export async function withTx<T>(fn: (tx: Tx) => Promise<T>, opts: { retries?: number; timeoutMs?: number } = {}): Promise<T> {
  const retries = opts.retries ?? 3;
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(fn, { isolationLevel: 'ReadCommitted', maxWait: 10_000, timeout: opts.timeoutMs ?? 20_000 });
    } catch (err) {
      if (err instanceof AppError) throw err;
      if (attempt < retries && isRetryable(err)) {
        await new Promise((r) => setTimeout(r, 20 * 2 ** attempt + Math.floor(Math.random() * 20)));
        continue;
      }
      if (isRetryable(err)) throw new AppError('CONFLICT', 'Hệ thống đang đông, vui lòng thử lại.', { retryable: true, status: 503 });
      throw err;
    }
  }
}

/** Khóa hàng campaign_users (thứ tự khóa #1). Trả về null nếu chưa tham gia. */
export async function lockParticipant(tx: Tx, campaignId: string, userId: string): Promise<{ id: string; status: string; referral_code: string } | null> {
  const rows = await tx.$queryRaw<{ id: string; status: string; referral_code: string }[]>`
    SELECT id, status::text AS status, referral_code FROM campaign_users
    WHERE campaign_id = ${campaignId}::uuid AND user_id = ${userId}::uuid FOR UPDATE`;
  return rows[0] ?? null;
}

/** Khóa hàng game_runs (thứ tự khóa #2) — chỉ trả về nếu thuộc user (chống IDOR) */
export async function lockRun(tx: Tx, runId: string, userId: string): Promise<{ id: string; status: string; campaign_id: string; run_number: number } | null> {
  const rows = await tx.$queryRaw<{ id: string; status: string; campaign_id: string; run_number: number }[]>`
    SELECT id, status::text AS status, campaign_id, run_number FROM game_runs
    WHERE id = ${runId}::uuid AND user_id = ${userId}::uuid FOR UPDATE`;
  return rows[0] ?? null;
}

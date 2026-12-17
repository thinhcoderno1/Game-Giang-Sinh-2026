import type { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { devToolsEnabled } from '@/lib/env';
import { requirePlayer } from '@/lib/auth/session';
import { AppError } from '@/lib/server/errors';
import { fail, ok } from '@/lib/server/http';
import { runStageParams } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';

/**
 * CHỈ development: trả về lời giải đã lưu cho minigame CỦA CHÍNH người dùng để nghiệm thu nhanh.
 * Không cấp điểm — vẫn phải nộp qua API submit (server kiểm tra như bình thường). Production: 404.
 */
export async function GET(req: NextRequest) {
  try {
    if (!devToolsEnabled()) throw new AppError('NOT_FOUND', 'Not found');
    const user = await requirePlayer();
    const q = req.nextUrl.searchParams;
    const { runId, level, stage } = runStageParams.parse({ runId: q.get('runId'), level: q.get('level'), stage: q.get('stage') });
    const p = await prisma.puzzleInstance.findFirst({ where: { runId, level, stage, progress: { run: { userId: user.id } } }, select: { solutionJson: true } });
    if (!p) throw new AppError('NOT_FOUND', 'Không tìm thấy thử thách.');
    return ok({ state: p.solutionJson as number[] });
  } catch (e) {
    return fail(e);
  }
}

import { NextResponse } from 'next/server';
import { campaignStatus, getCampaign } from '@/lib/campaign/service';
import { getNow } from '@/lib/server/clock';
import { fail } from '@/lib/server/http';
import { TEASER_PRIZES } from '@/lib/campaign/definition';

export const dynamic = 'force-dynamic';

/**
 * Thông tin CÔNG KHAI tối thiểu cho trang giới thiệu (V2 §6): thời gian, trạng thái và 4 giải nổi bật.
 * KHÔNG trả bảng quà đầy đủ, tồn kho, xác suất, bản đồ hay bất kỳ dữ liệu cá nhân nào —
 * các dữ liệu đó chỉ có qua API yêu cầu đăng nhập (/api/campaign/prizes, /api/game/dashboard…).
 */
export async function GET() {
  try {
    const now = await getNow();
    const c = await getCampaign();
    const status = campaignStatus(c, now);
    return NextResponse.json(
      {
        ok: true,
        data: {
          serverNow: now.toISOString(),
          startAt: c.startAt.toISOString(),
          endAt: c.endAt.toISOString(),
          status: { phase: status.phase, accepting: status.accepting, reason: status.reason },
          highlights: TEASER_PRIZES.map((p) => ({ name: p.name })),
        },
      },
      { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=60' } },
    );
  } catch (e) {
    return fail(e);
  }
}

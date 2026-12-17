import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/auth';
import { toCsv } from '@/lib/admin/csv';
import { CAN_READ } from '@/lib/admin/rbac';
import { exportData } from '@/lib/admin/services';
import { enforce } from '@/lib/security/rate-limit';
import { fail } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

const type = z.enum(['players', 'referrals', 'rewards', 'redemptions', 'challenges']);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();

export async function GET(req: NextRequest, ctx: { params: Promise<{ type: string }> }) {
  try {
    const t = type.parse((await ctx.params).type);
    const sp = req.nextUrl.searchParams;
    const from = day.parse(sp.get('from') || undefined);
    const to = day.parse(sp.get('to') || undefined);
    const status = z.string().max(30).optional().parse(sp.get('status') || undefined);
    const a = await requireAdmin(CAN_READ);
    enforce('admin', a.id);
    const data = await exportData(a, t, { from, to, status });
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(toCsv(data.headers, data.rows), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="dato-quest-${t}-${stamp}.csv"`,
        'Cache-Control': 'no-store, private',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (e) {
    return fail(e);
  }
}

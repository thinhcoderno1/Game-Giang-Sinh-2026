import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Health check cho Coolify/Docker: kiểm tra app + kết nối DB. Không lộ thông tin cấu hình. */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: 'ok', db: 'ok', time: new Date().toISOString() }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ status: 'degraded', db: 'error' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

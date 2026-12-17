import { describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';

/**
 * Hồi quy lỗi lệch múi giờ: adapter-pg ghi DateTime không kèm múi giờ. Nếu phiên DB không ở UTC
 * (máy dev đang GMT+7) thì thời điểm lưu trong DB và mọi so sánh với now() trong SQL lệch 7 giờ.
 */
describe('Múi giờ phiên database', () => {
  it('mọi phiên Prisma chạy TimeZone=UTC', async () => {
    const r = await prisma.$queryRaw<{ tz: string }[]>`SELECT current_setting('TimeZone') AS tz`;
    expect(r[0]!.tz).toBe('UTC');
  });

  it('thời điểm ghi bằng Prisma trùng khớp thời điểm thật trong SQL (epoch)', async () => {
    const d = new Date('2026-12-18T02:00:00.000Z');
    const state = `tz-${Date.now()}-probe`;
    await prisma.authState.create({ data: { state, codeVerifier: 'x', nonce: 'x', returnTo: '/', expiresAt: d } });
    const r = await prisma.$queryRaw<{ ms: number }[]>`SELECT (EXTRACT(EPOCH FROM expires_at) * 1000)::float8 AS ms FROM auth_states WHERE state = ${state}`;
    expect(r[0]!.ms).toBe(d.getTime());
    await prisma.authState.delete({ where: { state } });
  });

  it('giá trị mặc định now() của DB đọc ra đúng giờ thật (sai lệch < 1 phút)', async () => {
    const r = await prisma.$queryRaw<{ t: Date }[]>`SELECT now() AS t`;
    expect(Math.abs(r[0]!.t.getTime() - Date.now())).toBeLessThan(60_000);
  });
});

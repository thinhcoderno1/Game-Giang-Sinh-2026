import 'server-only';
import { prisma } from '@/lib/db';
import { devToolsEnabled } from '@/lib/env';

/**
 * Thời gian hiện tại của server. Production: luôn giờ thật.
 * Development (DEV_TOOLS_ENABLED): có thể giả lập qua bảng dev_clock để nghiệm thu không cần chờ ngày thật.
 * Giờ máy khách KHÔNG BAO GIỜ được dùng để quyết định nghiệp vụ (DATE-03).
 */
export async function getNow(): Promise<Date> {
  const real = new Date();
  if (!devToolsEnabled()) return real;
  const row = await prisma.devClock.findUnique({ where: { id: 1 } });
  if (!row) return real;
  if (row.fixedNow) return row.fixedNow;
  return new Date(real.getTime() + Number(row.offsetMs));
}

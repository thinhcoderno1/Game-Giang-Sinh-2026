import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/lib/generated/prisma/client';
import { getEnv } from '@/lib/env';

/** Tham số phiên PostgreSQL dùng chung cho app, script và test */
export const DB_SESSION_OPTIONS = '-c TimeZone=UTC';

const globalForPrisma = globalThis as unknown as { __prisma?: PrismaClient };

function create(): PrismaClient {
  const env = getEnv();
  // BẮT BUỘC TimeZone=UTC cho mọi phiên: adapter ghi DateTime dạng không múi giờ, nếu phiên DB ở múi giờ khác
  // thì giá trị lưu và mọi so sánh với now() trong SQL sẽ lệch (đã phát hiện khi DB chạy GMT+7).
  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL, max: env.DB_POOL_MAX, options: DB_SESSION_OPTIONS });
  return new PrismaClient({ adapter });
}

export const prisma: PrismaClient = globalForPrisma.__prisma ?? create();
if (process.env.NODE_ENV !== 'production') globalForPrisma.__prisma = prisma;

export type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

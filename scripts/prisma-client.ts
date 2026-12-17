// PrismaClient cho script CLI (ngoài Next.js)
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generated/prisma/client';

export function scriptPrisma(url = process.env.DATABASE_URL): PrismaClient {
  if (!url) throw new Error('DATABASE_URL chưa được cấu hình');
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 5, options: '-c TimeZone=UTC' /* xem lib/db.ts */ }) });
}

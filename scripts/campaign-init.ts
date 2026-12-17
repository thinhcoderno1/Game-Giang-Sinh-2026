// Khởi tạo cấu hình chiến dịch (an toàn cho production, idempotent). Chạy: pnpm campaign:init
import { bootstrapCampaign } from '../lib/campaign/bootstrap';
import { CONFIG_VERSION } from '../lib/campaign/definition';
import { scriptPrisma } from './prisma-client';

const db = scriptPrisma();
const r = await bootstrapCampaign(db, process.env.CAMPAIGN_SLUG ?? 'noel-2026');
console.log(`[campaign:init] campaign ${r.campaignId} ${r.created ? 'đã tạo (DRAFT)' : 'đã tồn tại (không thay đổi)'} — config ${CONFIG_VERSION}`);
await db.$disconnect();

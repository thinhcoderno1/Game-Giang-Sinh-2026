/**
 * Khởi tạo cấu hình chiến dịch vào DB (idempotent). An toàn cho production:
 * - Tạo campaign ở trạng thái DRAFT nếu chưa có; KHÔNG sửa campaign đã tồn tại.
 * - Tạo reward_definitions cho CONFIG_VERSION nếu chưa có; KHÔNG sửa bản ghi cũ.
 * - Tạo reward_inventory cho quà giới hạn nếu chưa có; KHÔNG ghi đè tồn kho hiện tại.
 * Không import 'server-only' để script/test dùng được.
 */
import type { PrismaClient } from '@/lib/generated/prisma/client';
import { CAMPAIGN, CONFIG_VERSION, MILESTONES } from './definition';
import { FINAL_REWARDS } from './final-rewards';

export async function bootstrapCampaign(db: PrismaClient, slug: string = CAMPAIGN.slug): Promise<{ campaignId: string; created: boolean }> {
  let campaign = await db.campaign.findUnique({ where: { slug } });
  let created = false;
  if (!campaign) {
    campaign = await db.campaign.create({
      data: {
        slug,
        name: CAMPAIGN.name,
        startAt: new Date(CAMPAIGN.startAt),
        endAt: new Date(CAMPAIGN.endAt),
        redeemUntil: new Date(CAMPAIGN.redeemUntil),
        timezone: CAMPAIGN.timezone,
        state: 'DRAFT',
        configVersion: CONFIG_VERSION,
      },
    });
    created = true;
  }
  const rows: {
    code: string;
    sourceType: 'MILESTONE' | 'FINAL';
    name: string;
    kind: string;
    tier: string;
    conditions: string;
    weightBp: number | null;
    quantity: number | null;
    isFree: boolean;
    codeMode: string;
    sortOrder: number;
  }[] = [
    ...MILESTONES.map((m, i) => ({ code: m.code, sourceType: 'MILESTONE' as const, name: m.name, kind: m.kind, tier: m.tier, conditions: m.conditions, weightBp: null, quantity: null, isFree: false, codeMode: m.codeMode, sortOrder: 100 + i })),
    ...FINAL_REWARDS.map((f, i) => ({ code: f.code, sourceType: 'FINAL' as const, name: f.name, kind: f.kind, tier: f.tier, conditions: f.conditions, weightBp: f.weightBp, quantity: f.quantity, isFree: f.isFree, codeMode: f.codeMode, sortOrder: 200 + i })),
  ];
  await db.rewardDefinition.createMany({
    data: rows.map((r) => ({ ...r, campaignId: campaign.id, configVersion: CONFIG_VERSION })),
    skipDuplicates: true,
  });
  const limited = await db.rewardDefinition.findMany({ where: { campaignId: campaign.id, configVersion: CONFIG_VERSION, quantity: { not: null } } });
  await db.rewardInventory.createMany({
    data: limited.map((d) => ({ rewardDefinitionId: d.id, initialQuantity: d.quantity!, remainingQuantity: d.quantity! })),
    skipDuplicates: true,
  });
  return { campaignId: campaign.id, created };
}

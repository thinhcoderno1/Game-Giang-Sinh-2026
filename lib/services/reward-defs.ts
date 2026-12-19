import 'server-only';
import type { RewardDefinition } from '@/lib/generated/prisma/client';
import { prisma, type Tx } from '@/lib/db';
import { CONFIG_VERSION } from '@/lib/campaign/definition';

const cache = new Map<string, Map<string, RewardDefinition>>();

/** Định nghĩa quà của phiên bản cấu hình hiện tại (bất biến theo version → cache an toàn) */
export async function rewardDefs(db: Tx | typeof prisma, campaignId: string): Promise<Map<string, RewardDefinition>> {
  const key = `${campaignId}:${CONFIG_VERSION}`;
  const hit = cache.get(key);
  if (hit && hit.size > 0) return hit;
  const rows = await db.rewardDefinition.findMany({ where: { campaignId, configVersion: CONFIG_VERSION }, orderBy: { sortOrder: 'asc' } });
  const map = new Map(rows.map((r) => [r.code, r]));
  if (map.size > 0) cache.set(key, map);
  return map;
}

export async function rewardDef(db: Tx | typeof prisma, campaignId: string, code: string): Promise<RewardDefinition> {
  const d = (await rewardDefs(db, campaignId)).get(code);
  if (!d) throw new Error(`Reward definition missing: ${code} (${CONFIG_VERSION}) — chạy seed cấu hình chiến dịch`);
  return d;
}

export function finalRewardInventory(campaignId: string) {
  return prisma.rewardDefinition.findMany({
    where: { campaignId, configVersion: CONFIG_VERSION, sourceType: 'FINAL' },
    orderBy: { sortOrder: 'asc' },
    include: { inventory: { select: { initialQuantity: true, remainingQuantity: true } } },
  });
}

export function clearRewardDefCache(): void {
  cache.clear();
}

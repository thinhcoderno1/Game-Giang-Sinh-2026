import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { resetEnvCache } from '@/lib/env';
import { forcedClaim, makeEligibleRun, setInventory, simulateReferrals, assertDevTools, skipTo } from '@/lib/dev/tools';
import { getRunMap } from '@/lib/services/challenges';
import { ensureParticipant } from '@/lib/services/participants';
import { getCampaign } from '@/lib/campaign/service';
import { makeUser, resetDb, setupCampaign, vn } from './helpers';

const NOW = vn('2026-12-18 10:00');

beforeEach(async () => {
  await resetDb();
  await setupCampaign();
});
afterEach(() => {
  process.env.APP_ENV = 'test';
  process.env.DEV_TOOLS_ENABLED = 'true';
  resetEnvCache();
});

describe('Công cụ giả lập (DEV-only)', () => {
  it('bị chặn (NOT_FOUND) khi DEV_TOOLS_ENABLED=false', () => {
    process.env.DEV_TOOLS_ENABLED = 'false';
    resetEnvCache();
    expect(() => assertDevTools()).toThrowError(expect.objectContaining({ code: 'NOT_FOUND' }));
  });

  it('simulateReferrals: 5 bạn vượt 3 màn đầu → người mời được thêm đúng 1 lượt', async () => {
    const u = await makeUser();
    await ensureParticipant(await getCampaign(), u, NOW);
    await simulateReferrals(u, 5, true, NOW);
    expect(await prisma.referral.count({ where: { inviterId: u.id, status: 'QUALIFIED' } })).toBe(5);
    expect(await prisma.runGrant.count({ where: { userId: u.id, source: 'REFERRAL' } })).toBe(1);
  });

  it('makeEligibleRun + forcedClaim đi qua claimFinal thật: trừ tồn kho, giới hạn 1 FREE', async () => {
    const u = await makeUser();
    const runId = await makeEligibleRun(u, NOW);
    const r = await forcedClaim(u, runId, 'FREE_VPS_GOLD', NOW);
    expect(r.reward.code).toBe('FREE_VPS_GOLD');
    const inv = await prisma.rewardInventory.findFirstOrThrow({ where: { definition: { code: 'FREE_VPS_GOLD' } } });
    expect(inv.remainingQuantity).toBe(1);
    expect(await prisma.freeRewardClaim.count({ where: { userId: u.id } })).toBe(1);
  });

  it('forcedClaim chọn đúng quà Common và từ chối quà đã hết suất', async () => {
    const u = await makeUser();
    await setInventory('VPS_88', 0);
    const runId = await makeEligibleRun(u, NOW);
    await expect(forcedClaim(u, runId, 'VPS_88', NOW)).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    const r = await forcedClaim(u, runId, 'CLOUD_50_SSD10', NOW);
    expect(r.reward.code).toBe('CLOUD_50_SSD10');
  });

  it('skipTo: hoàn thành nhanh tới màn 7 qua service thật (để playtest màn khó)', async () => {
    const u = await makeUser();
    const runId = await skipTo(u, 7, 1, NOW);
    const map = await getRunMap(u, runId);
    expect(map.challengesCompleted).toBe(6);
    expect(map.next).toEqual({ level: 7, stage: 1 });
    expect(map.score).toBe(180);
  });
});

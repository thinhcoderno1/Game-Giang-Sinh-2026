/**
 * Kiểm thử tích hợp lõi: lượt chơi, v4 = 8 màn × 1 minigame (30 điểm/màn), điểm, mốc theo tài khoản, thời gian chương trình.
 * V1 → V2: các test điểm danh (CHECK-01/02/03) và khóa màn theo ngày (GAME-01) đã bị XÓA vì tính năng bị loại bỏ
 * theo yêu cầu V2 (§2: bỏ hoàn toàn điểm danh và mở khóa theo ngày). Ranh giới thời gian được kiểm tra trên cửa sổ chương trình.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { startRun } from '@/lib/services/runs';
import { getChallenge, getRunMap, saveChallengeProgress, startChallenge, submitChallenge, type ChallengeView } from '@/lib/services/challenges';
import { getDashboard } from '@/lib/services/dashboard';
import { ensureParticipant } from '@/lib/services/participants';
import { claimFinal } from '@/lib/services/rewards';
import { getCampaign } from '@/lib/campaign/service';
import { getEngine } from '@/lib/game/engines';
import { resetEnvCache } from '@/lib/env';
import { solveCaptcha } from '@/lib/security/captcha';
import { POINTS } from '@/lib/campaign/definition';
import { completeChallenges, completeLevels, makeUser, resetDb, setupCampaign, solveChallenge, vn } from './helpers';

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'OK';
  } catch (e) {
    return (e as { code?: string }).code ?? String(e);
  }
};

const points = (userId: string) => prisma.pointEvent.aggregate({ where: { userId }, _sum: { points: true } }).then((r) => r._sum.points ?? 0);
const NOW = vn('2026-12-18 10:00');

beforeEach(async () => {
  await resetDb();
  await setupCampaign();
});

describe('Thời gian chương trình', () => {
  it('DATE-02: trước 17/12 hoặc từ 26/12 → không cấp lượt, không chơi', async () => {
    const u = await makeUser();
    expect(await code(startRun(u, vn('2026-12-16 23:59:59')))).toBe('CAMPAIGN_NOT_STARTED');
    expect(await code(startRun(u, vn('2026-12-26 00:00:00')))).toBe('CAMPAIGN_ENDED');
    const c = await getCampaign();
    await ensureParticipant(c, u, vn('2026-12-16 10:00'));
    expect(await prisma.runGrant.count({ where: { userId: u.id } })).toBe(0);
    expect(await code(startRun(u, vn('2026-12-17 00:00:00')))).toBe('OK');
  });

  it('Chương trình tạm dừng → chặn thao tác mới', async () => {
    const u = await makeUser();
    await prisma.campaign.updateMany({ data: { state: 'PAUSED', publicNotice: 'Bảo trì' } });
    expect(await code(startRun(u, NOW))).toBe('CAMPAIGN_PAUSED');
  });

  it('V2: cả 8 màn hoàn thành được trong CÙNG MỘT NGÀY (không khóa theo ngày)', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    await completeLevels(u, r.runId, 8, NOW);
    const run = await prisma.gameRun.findUniqueOrThrow({ where: { id: r.runId } });
    expect(run.status).toBe('FINAL_ELIGIBLE');
    expect(await points(u.id)).toBe(240);
  });
});

describe('Lượt chơi & tài khoản', () => {
  it('AUTH-03: vào nhiều lần → chỉ 1 lượt mặc định', async () => {
    const u = await makeUser();
    const c = await getCampaign();
    for (let i = 0; i < 5; i++) await ensureParticipant(c, u, NOW);
    await Promise.all(Array.from({ length: 5 }, () => ensureParticipant(c, u, NOW)));
    expect(await prisma.runGrant.count({ where: { userId: u.id } })).toBe(1);
    expect(await prisma.campaignUser.count({ where: { userId: u.id } })).toBe(1);
  });

  it('AUTH-02: tài khoản chưa kích hoạt → không có lượt, không chơi', async () => {
    const u = await makeUser({ verified: false });
    expect(await code(startRun(u, NOW))).toBe('ACCOUNT_NOT_VERIFIED');
    expect(await prisma.runGrant.count({ where: { userId: u.id } })).toBe(0);
  });

  it('Chưa xác minh tài khoản (17/12): vẫn có lượt mặc định và chơi được — xác minh chỉ cần khi nhận quà / tính lượt mời', async () => {
    const u = await makeUser({ emailVerified: false });
    const c = await getCampaign();
    await ensureParticipant(c, u, NOW);
    expect(await prisma.runGrant.count({ where: { userId: u.id, source: 'DEFAULT' } })).toBe(1);
    expect(await code(startRun(u, NOW))).toBe('OK');
  });

  it('Xem dashboard / hướng dẫn KHÔNG tiêu lượt', async () => {
    const u = await makeUser();
    for (let i = 0; i < 3; i++) await getDashboard(u, NOW);
    expect(await prisma.gameRun.count({ where: { userId: u.id } })).toBe(0);
    const d = await getDashboard(u, NOW);
    expect(d.runs.available).toBe(1);
    expect(d.currentRun).toBeNull();
  });

  it('RUN-01: bắt đầu nhiều lần đồng thời → tối đa 1 lượt mở, không tiêu 2 grant', async () => {
    const u = await makeUser();
    const c = await getCampaign();
    await ensureParticipant(c, u, NOW);
    await prisma.runGrant.create({ data: { campaignId: c.id, userId: u.id, source: 'REFERRAL', batch: 1 } });
    const rs = await Promise.all(Array.from({ length: 8 }, () => startRun(u, NOW)));
    expect(new Set(rs.map((r) => r.runId)).size).toBe(1);
    expect(await prisma.gameRun.count({ where: { userId: u.id } })).toBe(1);
  });

  it('NO_RUN_AVAILABLE khi đã dùng hết lượt', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    await prisma.gameRun.update({ where: { id: r.runId }, data: { status: 'FINAL_CLAIMED' } });
    expect(await code(startRun(u, NOW))).toBe('NO_RUN_AVAILABLE');
  });

  it('AUTH-04: user B không truy cập được lượt của A (404, không lộ dữ liệu)', async () => {
    const a = await makeUser();
    const b = await makeUser();
    const r = await startRun(a, NOW);
    await startChallenge(a, r.runId, 1, 1, NOW, null);
    expect(await code(getRunMap(b, r.runId))).toBe('NOT_FOUND');
    expect(await code(getChallenge(b, r.runId, 1, 1))).toBe('NOT_FOUND');
    expect(await code(startChallenge(b, r.runId, 1, 1, NOW, null))).toBe('NOT_FOUND');
    expect(await code(submitChallenge(b, r.runId, 1, 1, [0], NOW, null))).toBe('NOT_FOUND');
    expect(await code(saveChallengeProgress(b, r.runId, 1, 1, [0], {}))).toBe('NOT_FOUND');
  });
});

describe('Minigame (v4: 8 màn × 1 minigame / lượt)', () => {
  it('Thứ tự: màn 2 khóa khi chưa xong màn 1; minigame 2–3 không còn tồn tại', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    expect(await code(startChallenge(u, r.runId, 2, 1, NOW, null))).toBe('LEVEL_LOCKED_BY_ORDER');
    expect(await code(startChallenge(u, r.runId, 1, 2, NOW, null))).toBe('NOT_FOUND');
    await solveChallenge(u, r.runId, 1, 1, NOW);
    expect(await code(startChallenge(u, r.runId, 3, 1, NOW, null))).toBe('LEVEL_LOCKED_BY_ORDER');
    expect(await code(startChallenge(u, r.runId, 2, 1, NOW, null))).toBe('OK');
    const map = await getRunMap(u, r.runId);
    expect(map.levels[0]!.status).toBe('COMPLETED');
    expect(map.levels[1]!.challenges[0]!.status).toBe('IN_PROGRESS');
    expect(map.levels[2]!.challenges[0]!.status).toBe('LOCKED');
    expect(map.next).toEqual({ level: 2, stage: 1 });
  });

  it('Mỗi màn đúng 1 minigame; 8 màn dùng đủ 4 engine', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    const map = await getRunMap(u, r.runId);
    expect(map.levels).toHaveLength(8);
    for (const l of map.levels) expect(l.challenges).toHaveLength(1);
    const engines = new Set(map.levels.flatMap((l) => l.challenges.map((c) => c.engine)));
    expect([...engines].sort()).toEqual(['circuit', 'grid', 'lights', 'nonogram']);
    expect(POINTS.totalChallenges).toBe(8);
    expect(POINTS.challengeComplete * POINTS.totalChallenges).toBe(POINTS.maxPerRun);
  });

  it('GAME-03/05: nộp trạng thái chưa đúng hoặc sai định dạng → không điểm', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    const v = await startChallenge(u, r.runId, 1, 1, NOW, null);
    const res = await submitChallenge(u, r.runId, 1, 1, v.state, NOW, null);
    expect(res.solved).toBe(false);
    expect(res.feedback?.message).toBeTruthy();
    expect(await code(submitChallenge(u, r.runId, 1, 1, [1, 2, 3], NOW, null))).toBe('INVALID_SUBMISSION');
    expect(await code(submitChallenge(u, r.runId, 1, 1, 'hack', NOW, null))).toBe('INVALID_SUBMISSION');
    expect(await code(submitChallenge(u, r.runId, 1, 1, v.state.map(() => 99), NOW, null))).toBe('INVALID_SUBMISSION');
    expect(await points(u.id)).toBe(0);
  });

  it('Không lộ seed/lời giải trong dữ liệu trả về client', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    for (const level of [1, 2, 3]) {
      if (level > 1) await solveChallenge(u, r.runId, level - 1, 1, NOW);
      const v = await startChallenge(u, r.runId, level, 1, NOW, null);
      const puzzle = await prisma.puzzleInstance.findFirstOrThrow({ where: { runId: r.runId, level, stage: 1 } });
      const json = JSON.stringify(v);
      expect(json).not.toContain(puzzle.seedInternal);
      expect(json).not.toContain('solution');
      expect(Object.keys(v)).not.toContain('solutionJson');
    }
  });

  it('Mỗi lượt có bộ puzzle riêng (chống chia sẻ đáp án)', async () => {
    const a = await makeUser();
    const b = await makeUser();
    const ra = await startRun(a, NOW);
    const rb = await startRun(b, NOW);
    const va = await startChallenge(a, ra.runId, 3, 1, NOW, null).catch(() => null);
    expect(va).toBeNull(); // khóa theo thứ tự
    await completeChallenges(a, ra.runId, 2, NOW);
    await completeChallenges(b, rb.runId, 2, NOW);
    const pa = await prisma.puzzleInstance.findMany({ where: { runId: ra.runId }, orderBy: [{ level: 'asc' }, { stage: 'asc' }] });
    const pb = await prisma.puzzleInstance.findMany({ where: { runId: rb.runId }, orderBy: [{ level: 'asc' }, { stage: 'asc' }] });
    expect(pa.map((p) => p.seedInternal)).not.toEqual(pb.map((p) => p.seedInternal));
    expect(JSON.stringify(pa[0]!.publicJson)).not.toEqual(JSON.stringify(pb[0]!.publicJson));
  });

  it('Puzzle sinh cho cả 8 màn đều có lời giải hợp lệ (engine.check của server)', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    await completeLevels(u, r.runId, 8, NOW);
    const all = await prisma.puzzleInstance.findMany({ where: { runId: r.runId } });
    expect(all).toHaveLength(8);
    for (const p of all) {
      const engine = getEngine(p.engine as 'circuit');
      expect(engine.check(p.publicJson, p.solutionJson as number[]).solved).toBe(true);
    }
  });

  it('GAME-07: nộp lại / đồng thời → tối đa +30/màn/lượt', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    const first = await solveChallenge(u, r.runId, 1, 1, NOW);
    expect(first.pointsAwarded).toBe(30);
    const again = await solveChallenge(u, r.runId, 1, 1, NOW);
    expect(again.alreadyCompleted).toBe(true);
    expect(again.pointsAwarded).toBe(0);
    await startChallenge(u, r.runId, 2, 1, NOW, null);
    const puzzle = await prisma.puzzleInstance.findUniqueOrThrow({ where: { runId_level_stage: { runId: r.runId, level: 2, stage: 1 } } });
    const rs = await Promise.all(Array.from({ length: 10 }, () => submitChallenge(u, r.runId, 2, 1, puzzle.solutionJson as number[], NOW, null)));
    expect(rs.filter((x) => x.pointsAwarded === 30)).toHaveLength(1);
    expect(await points(u.id)).toBe(60);
  });

  it('GAME-09: lưu tiến độ / chơi lại minigame không tiêu lượt, không cấp điểm; refresh giữ tiến độ', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    const v = (await startChallenge(u, r.runId, 1, 1, NOW, null)) as ChallengeView;
    const moved = v.state.map((x, i) => (i === 0 ? (x + 1) % 4 : x));
    await saveChallengeProgress(u, r.runId, 1, 1, moved, { moves: 1 });
    const reloaded = (await getChallenge(u, r.runId, 1, 1)) as ChallengeView;
    expect(reloaded.state).toEqual(moved);
    const reset = await saveChallengeProgress(u, r.runId, 1, 1, undefined, { reset: true });
    expect(reset.state).toEqual(v.state);
    const again = (await startChallenge(u, r.runId, 1, 1, NOW, null)) as ChallengeView;
    expect(JSON.stringify(again.publicData)).toBe(JSON.stringify(v.publicData)); // cùng puzzle
    expect(again.resetCount).toBe(1);
    expect(await prisma.gameRun.count({ where: { userId: u.id } })).toBe(1);
    expect(await points(u.id)).toBe(0);
    expect(await code(saveChallengeProgress(u, r.runId, 1, 1, [7, 7], {}))).toBe('INVALID_SUBMISSION');
  });
});

describe('Điểm & cột mốc (V2)', () => {
  const milestoneCodes = async (userId: string) =>
    (await prisma.rewardGrant.findMany({ where: { userId, sourceType: 'MILESTONE' }, include: { definition: true } })).map((m) => m.definition.code).sort();

  it('POINT-V4-01: 30 điểm/màn; mốc 30 = Voucher VPS giảm 20% ngay sau màn 1', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    expect(await milestoneCodes(u.id)).toEqual([]);
    const res = await solveChallenge(u, r.runId, 1, 1, NOW);
    expect(res.levelCompleted).toBe(true);
    expect(res.run!.newMilestones.map((m) => m.key)).toEqual(['BRONZE']);
    expect(await points(u.id)).toBe(30);
    expect(await milestoneCodes(u.id)).toEqual(['MILESTONE_VPS_20']);
  });

  it('POINT-V4-02: màn 3 → 90 (+3 tháng); màn 5 → 150 (giảm 35%); màn 6 → 180 (giảm 45%)', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    await completeChallenges(u, r.runId, 2, NOW);
    expect(await milestoneCodes(u.id)).toEqual(['MILESTONE_VPS_20']);
    await completeChallenges(u, r.runId, 3, NOW);
    expect(await milestoneCodes(u.id)).toEqual(['MILESTONE_VPS_20', 'MILESTONE_VPS_3M']);
    await completeChallenges(u, r.runId, 5, NOW);
    expect(await milestoneCodes(u.id)).toContain('MILESTONE_VPS_35');
    await completeChallenges(u, r.runId, 6, NOW);
    expect(await milestoneCodes(u.id)).toEqual(['MILESTONE_VPS_20', 'MILESTONE_VPS_35', 'MILESTONE_VPS_3M', 'MILESTONE_VPS_45']);
    const run = await prisma.gameRun.findUniqueOrThrow({ where: { id: r.runId } });
    expect(run.status).toBe('ACTIVE');
  });

  it('POINT-V4-03: 240 điểm + đủ 8 màn → mở kho quà cuối; 210 điểm (7 màn) → chưa', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    await completeChallenges(u, r.runId, 7, NOW);
    expect(await points(u.id)).toBe(210);
    let run = await prisma.gameRun.findUniqueOrThrow({ where: { id: r.runId } });
    expect(run.status).toBe('ACTIVE');
    expect(await code(claimFinal(u, r.runId, NOW))).toBe('FINAL_NOT_ELIGIBLE');
    const last = await solveChallenge(u, r.runId, 8, 1, NOW);
    expect(last.run!.newMilestones.map((m) => m.key)).toContain('LEGENDARY');
    run = await prisma.gameRun.findUniqueOrThrow({ where: { id: r.runId } });
    expect(run.status).toBe('FINAL_ELIGIBLE');
    const d = await getDashboard(u, NOW);
    expect(d.currentRun!.score).toBe(240);
    expect(d.currentRun!.finalEligible).toBe(true);
  });

  it('MILESTONE-ACCOUNT: quà mốc chỉ nhận 1 lần / tài khoản; lượt 2 chơi lại 8 màn với puzzle mới, vẫn đủ điều kiện kho quà riêng', async () => {
    const u = await makeUser();
    const r1 = await startRun(u, NOW);
    await completeLevels(u, r1.runId, 8, NOW);
    await claimFinal(u, r1.runId, NOW);
    const c = await getCampaign();
    await prisma.runGrant.create({ data: { campaignId: c.id, userId: u.id, source: 'REFERRAL', batch: 1 } });
    const r2 = await startRun(u, NOW);
    expect(r2.runNumber).toBe(2);
    let d = await getDashboard(u, NOW);
    expect(d.currentRun!.score).toBe(0); // điểm tính theo lượt, lượt mới bắt đầu từ 0
    expect(d.milestones.filter((m) => m.claimed)).toHaveLength(4); // đã nhận ở lượt 1
    await completeLevels(u, r2.runId, 8, NOW); // cùng ngày
    const run2 = await prisma.gameRun.findUniqueOrThrow({ where: { id: r2.runId } });
    expect(run2.status).toBe('FINAL_ELIGIBLE');
    expect(await prisma.rewardGrant.count({ where: { userId: u.id, sourceType: 'MILESTONE' } })).toBe(4);
    expect(await prisma.rewardGrant.count({ where: { userId: u.id, sourceType: 'MILESTONE', runId: r2.runId } })).toBe(0);
    const p1 = await prisma.puzzleInstance.findMany({ where: { runId: r1.runId }, select: { seedInternal: true } });
    const p2 = await prisma.puzzleInstance.findMany({ where: { runId: r2.runId }, select: { seedInternal: true } });
    expect(p2).toHaveLength(8);
    expect(p2.some((p) => p1.some((q) => q.seedInternal === p.seedInternal))).toBe(false);
    d = await getDashboard(u, NOW);
    expect(d.currentRun!.finalEligible).toBe(true);
  });
});

describe('CAPTCHA có điều kiện (V2 §5)', () => {
  it('rủi ro thấp → không hỏi; rủi ro ≥30 → CAPTCHA_REQUIRED; vượt CAPTCHA (mock) → chơi tiếp, không mất tiến độ', async () => {
    process.env.CAPTCHA_PROVIDER = 'mock';
    resetEnvCache();
    try {
      const u = await makeUser();
      const run = await startRun(u, NOW);
      const sid = `test-session-${u.id}`;
      await prisma.session.create({ data: { id: sid, userId: u.id, expiresAt: new Date(NOW.getTime() + 3600_000) } });
      const sess = () => prisma.session.findUniqueOrThrow({ where: { id: sid } });
      // Rủi ro thấp: không bị hỏi
      await startChallenge(u, run.runId, 1, 1, NOW, await sess());
      // Rủi ro chạm ngưỡng → bị hỏi khi nộp / bắt đầu tiếp
      const campaignId = (await getCampaign()).id;
      await prisma.campaignUser.update({ where: { campaignId_userId: { campaignId, userId: u.id } }, data: { riskScore: 30 } });
      const sol = (await prisma.puzzleInstance.findUniqueOrThrow({ where: { runId_level_stage: { runId: run.runId, level: 1, stage: 1 } } })).solutionJson as number[];
      // Tiếp tục minigame đang dở KHÔNG bị hỏi (không mất chỗ); nộp bài thì bị hỏi
      expect((await startChallenge(u, run.runId, 1, 1, NOW, await sess())).status).toBe('IN_PROGRESS');
      expect(await code(submitChallenge(u, run.runId, 1, 1, sol, NOW, await sess()))).toBe('CAPTCHA_REQUIRED');
      // Token sai → vẫn bị chặn
      expect(await code(solveCaptcha(sid, 'wrong', null, NOW))).toBe('CAPTCHA_REQUIRED');
      // Token đúng → chơi tiếp, minigame đã bắt đầu vẫn còn nguyên
      await solveCaptcha(sid, 'mock-pass', null, NOW);
      const r = await submitChallenge(u, run.runId, 1, 1, sol, NOW, await sess());
      expect(r.solved).toBe(true);
      expect(r.pointsAwarded).toBe(30);
      // CAPTCHA không đổi trạng thái tham gia (không loại người chơi)
      const cu = await prisma.campaignUser.findUniqueOrThrow({ where: { campaignId_userId: { campaignId, userId: u.id } } });
      expect(cu.status).toBe('ACTIVE');
    } finally {
      process.env.CAPTCHA_PROVIDER = 'none';
      resetEnvCache();
    }
  });
});

describe('Lượt chơi tạo trước v4 (3 minigame/màn)', () => {
  it('Tiến độ/điểm minigame 2–3 cũ bị bỏ qua: không cộng điểm thừa, không mở kho quà sớm; chơi tiếp đúng thứ tự', async () => {
    const u = await makeUser();
    const r = await startRun(u, NOW);
    await solveChallenge(u, r.runId, 1, 1, NOW);
    // Mô phỏng dữ liệu cũ: màn 1–3 đủ 3 minigame (+10 mỗi minigame)
    const legacy = [[1, 2], [1, 3], [2, 1], [2, 2], [2, 3], [3, 1], [3, 2], [3, 3]] as const;
    for (const [level, stage] of legacy) {
      const pz = await prisma.puzzleInstance.create({ data: { runId: r.runId, level, stage, engine: 'grid', variant: 'latin', size: 3, publicJson: { size: 3, variant: 'latin', givens: [] }, solutionJson: [], rulesVersion: 'quest-v2', difficultyVersion: 'old', seedInternal: `legacy-${level}-${stage}`, metricsJson: {}, generatorSource: 'test' } });
      await prisma.challengeProgress.create({ data: { runId: r.runId, level, stage, engine: 'grid', puzzleInstanceId: pz.id, startedAt: NOW, status: 'COMPLETED', completedAt: NOW, solveMs: 1000 } });
      const c = await getCampaign();
      await prisma.pointEvent.create({ data: { campaignId: c.id, userId: u.id, runId: r.runId, sourceType: 'CHALLENGE_COMPLETE', sourceKey: `${r.runId}:${level}:${stage}`, points: 10 } });
    }
    const map = await getRunMap(u, r.runId);
    expect(map.challengesCompleted).toBe(3); // màn 1, 2, 3 (chỉ minigame 1)
    expect(map.score).toBe(90);
    expect(map.next).toEqual({ level: 4, stage: 1 });
    const d = await getDashboard(u, NOW);
    expect(d.currentRun!.score).toBe(90);
    expect(await code(claimFinal(u, r.runId, NOW))).toBe('FINAL_NOT_ELIGIBLE');
    // Màn 4 đang chơi dở từ bản cũ bằng loại minigame khác cấu hình mới (Sudoku mini thay vì Tô ô hình)
    // → chơi/chấm theo puzzle đã phát, giải xong được +30 → 120 điểm
    const g = getEngine('grid').generate({ engine: 'grid', variant: 'latin', size: 3, params: { givenRatio: 0.5 } }, 'legacy-seed-4');
    const pz4 = await prisma.puzzleInstance.create({ data: { runId: r.runId, level: 4, stage: 1, engine: 'grid', variant: 'latin', size: 3, publicJson: g.publicData as object, solutionJson: g.solution, rulesVersion: 'quest-v2', difficultyVersion: 'old', seedInternal: 'legacy-seed-4', metricsJson: {}, generatorSource: 'test' } });
    await prisma.challengeProgress.create({ data: { runId: r.runId, level: 4, stage: 1, engine: 'grid', puzzleInstanceId: pz4.id, startedAt: NOW } });
    const view = (await startChallenge(u, r.runId, 4, 1, NOW, null)) as ChallengeView;
    expect(view.engine).toBe('grid');
    expect(view.variant).toBe('latin');
    const res = await solveChallenge(u, r.runId, 4, 1, NOW);
    expect(res.solved).toBe(true);
    expect(res.run!.score).toBe(120);
    expect(res.run!.challengesCompleted).toBe(4);
  });
});

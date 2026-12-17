import 'server-only';
import { randomBytes } from 'node:crypto';
import type { User } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/db';
import { LEVELS, POINTS, REFERRAL, RULES_VERSION, challengeDef, type ChallengeDef, type LevelDef } from '@/lib/campaign/definition';
import { assertAccepting, getCampaign } from '@/lib/campaign/service';
import { getEngine, stateInDomain, type CheckResult } from '@/lib/game/engines';
import { DIFFICULTY_VERSION } from '@/lib/game/levels';
import { challengeSourceKey } from '@/lib/points/rules';
import { assertCaptcha } from '@/lib/security/captcha';
import { recordSignal } from '@/lib/security/risk';
import { fastSolveFloorMs } from '@/lib/security/risk-rules';
import { audit, track } from '@/lib/server/audit';
import { AppError } from '@/lib/server/errors';
import { lockParticipant, lockRun, withTx } from '@/lib/server/tx';
import { tryQualifyReferralForInvitee } from './referrals';
import { OPEN_RUN_STATUSES, evaluateRun, type RunEvaluation } from './run-eval';

/**
 * v4 — 8 màn × 1 minigame = 8 thử thách mỗi lượt (30 điểm/màn).
 * - Thứ tự bắt buộc: màn N mở khi màn N-1 hoàn thành.
 * - Không khóa theo ngày, không bắt chờ: cả 8 màn có thể hoàn thành trong một ngày.
 * - Mỗi lượt có bộ puzzle riêng (seed CSPRNG mỗi minigame) → hạn chế chia sẻ đáp án.
 * - Server lưu publicData + lời giải; chỉ `engine.check()` phía server quyết định thắng.
 */

export type ChallengeStatus = 'LOCKED' | 'AVAILABLE' | 'IN_PROGRESS' | 'COMPLETED';

export interface ChallengeSummary {
  level: number;
  stage: number;
  engine: ChallengeDef['engine'];
  variant: string;
  size: number;
  name: string;
  hint: string;
  status: ChallengeStatus;
  solveMs: number | null;
}

export interface LevelSummary {
  level: number;
  name: string;
  difficulty: LevelDef['difficulty'];
  targetMinutes: [number, number];
  story: string;
  status: 'LOCKED' | 'AVAILABLE' | 'IN_PROGRESS' | 'COMPLETED';
  completed: number;
  challenges: ChallengeSummary[];
}

export interface RunMap {
  runId: string;
  runNumber: number;
  runStatus: string;
  score: number;
  challengesCompleted: number;
  levels: LevelSummary[];
  /** Minigame tiếp theo cần chơi (null khi xong cả 24) */
  next: { level: number; stage: number } | null;
}

export interface ChallengeView extends ChallengeSummary {
  runId: string;
  levelName: string;
  publicData: unknown;
  state: number[];
  startedAt: string;
  completedAt: string | null;
  resetCount: number;
}

function defOrThrow(level: number, stage: number): ChallengeDef {
  const def = Number.isInteger(level) && Number.isInteger(stage) ? challengeDef(level, stage) : undefined;
  if (!def) throw new AppError('NOT_FOUND', 'Thử thách không tồn tại.');
  return def;
}

async function loadOwnedRun(user: User, runId: string) {
  const run = await prisma.gameRun.findFirst({ where: { id: runId, userId: user.id } });
  // Không xác nhận sự tồn tại lượt của người khác (chống IDOR)
  if (!run) throw new AppError('NOT_FOUND', 'Không tìm thấy lượt chơi.');
  return run;
}

/** Chỉ số tuyến tính 0..(totalChallenges-1) của (level, stage) */
const ord = (level: number, stage: number) => (level - 1) * POINTS.challengesPerLevel + (stage - 1);
/**
 * v4: mỗi màn 1 minigame. Tiến độ minigame 2–3 của lượt tạo trước v4 (3 minigame/màn) KHÔNG còn thuộc hành trình
 * → bỏ qua khi tính trạng thái/điểm (tránh lệch chỉ số và cộng điểm thừa). Dữ liệu cũ giữ nguyên trong DB.
 */
const inCurrentLayout = (p: { stage: number }) => p.stage >= 1 && p.stage <= POINTS.challengesPerLevel;

/**
 * Puzzle đã phát là nguồn sự thật về loại minigame (lượt tạo trước v4 có thể đang chơi dở minigame khác loại
 * với cấu hình hiện tại) → chơi/chấm theo engine/biến thể/kích thước đã lưu.
 */
function effectiveDef(def: ChallengeDef, puzzle: { engine: string; variant: string; size: number }): ChallengeDef {
  if (puzzle.engine === def.engine && puzzle.variant === def.variant && puzzle.size === def.size) return def;
  return { ...def, engine: puzzle.engine as ChallengeDef['engine'], variant: puzzle.variant, size: puzzle.size };
}

/** Trạng thái từng minigame từ tiến độ đã lưu — thuần, dùng chung bởi bản đồ và kiểm tra quyền chơi */
export function computeStatuses(progress: { level: number; stage: number; status: string; solveMs: number | null }[]): Map<number, { status: ChallengeStatus; solveMs: number | null }> {
  const byOrd = new Map(progress.filter(inCurrentLayout).map((p) => [ord(p.level, p.stage), p]));
  const out = new Map<number, { status: ChallengeStatus; solveMs: number | null }>();
  let unlocked = true;
  for (let i = 0; i < POINTS.totalChallenges; i++) {
    const p = byOrd.get(i);
    if (p?.status === 'COMPLETED') {
      out.set(i, { status: 'COMPLETED', solveMs: p.solveMs });
      continue;
    }
    if (p) out.set(i, { status: 'IN_PROGRESS', solveMs: null });
    else out.set(i, { status: unlocked ? 'AVAILABLE' : 'LOCKED', solveMs: null });
    unlocked = false; // mọi minigame sau minigame chưa xong đầu tiên đều khóa
  }
  return out;
}

function summarize(level: number, stage: number, st: { status: ChallengeStatus; solveMs: number | null }, played?: ChallengeDef): ChallengeSummary {
  const def = played ?? defOrThrow(level, stage);
  return { level, stage, engine: def.engine, variant: def.variant, size: def.size, name: def.name, hint: def.hint, status: st.status, solveMs: st.solveMs };
}

export async function getRunMap(user: User, runId: string): Promise<RunMap> {
  const run = await loadOwnedRun(user, runId);
  const progress = await prisma.challengeProgress.findMany({ where: { runId: run.id }, select: { level: true, stage: true, status: true, solveMs: true } });
  const statuses = computeStatuses(progress);
  let next: RunMap['next'] = null;
  const levels: LevelSummary[] = LEVELS.map((l) => {
    const challenges = l.challenges.map((c) => summarize(l.level, c.stage, statuses.get(ord(l.level, c.stage))!));
    const completed = challenges.filter((c) => c.status === 'COMPLETED').length;
    if (!next) {
      const firstOpen = challenges.find((c) => c.status === 'AVAILABLE' || c.status === 'IN_PROGRESS');
      if (firstOpen) next = { level: firstOpen.level, stage: firstOpen.stage };
    }
    const status: LevelSummary['status'] =
      completed === challenges.length ? 'COMPLETED' : challenges.some((c) => c.status === 'IN_PROGRESS' || (c.status === 'COMPLETED')) ? 'IN_PROGRESS' : challenges[0]!.status === 'AVAILABLE' ? 'AVAILABLE' : 'LOCKED';
    return { level: l.level, name: l.name, difficulty: l.difficulty, targetMinutes: l.targetMinutes, story: l.story, status, completed, challenges };
  });
  const challengesCompleted = progress.filter((p) => inCurrentLayout(p) && p.status === 'COMPLETED').length;
  return { runId: run.id, runNumber: run.runNumber, runStatus: run.status, score: challengesCompleted * POINTS.challengeComplete, challengesCompleted, levels, next };
}

async function loadProgress(runId: string, level: number, stage: number) {
  return prisma.challengeProgress.findUnique({ where: { runId_level_stage: { runId, level, stage } }, include: { puzzle: { select: { publicJson: true, engine: true, variant: true, size: true } } } });
}

function toView(runId: string, level: number, stage: number, p: NonNullable<Awaited<ReturnType<typeof loadProgress>>>): ChallengeView {
  const def = effectiveDef(defOrThrow(level, stage), p.puzzle);
  const engine = getEngine(def.engine);
  const publicData = p.puzzle.publicJson;
  const state = Array.isArray(p.state) ? (p.state as number[]) : engine.initialState(publicData);
  return {
    ...summarize(level, stage, { status: p.status === 'COMPLETED' ? 'COMPLETED' : 'IN_PROGRESS', solveMs: p.solveMs }, def),
    runId,
    levelName: LEVELS[level - 1]!.name,
    publicData,
    state,
    startedAt: p.startedAt.toISOString(),
    completedAt: p.completedAt?.toISOString() ?? null,
    resetCount: p.resetCount,
  };
}

async function assertAccessible(runId: string, level: number, stage: number): Promise<void> {
  const progress = await prisma.challengeProgress.findMany({ where: { runId }, select: { level: true, stage: true, status: true, solveMs: true } });
  const st = computeStatuses(progress).get(ord(level, stage));
  if (!st || st.status === 'LOCKED') {
    const prevLevelDone = progress.filter((p) => inCurrentLayout(p) && p.level === level - 1 && p.status === 'COMPLETED').length === POINTS.challengesPerLevel;
    if (level > 1 && !prevLevelDone) throw new AppError('LEVEL_LOCKED_BY_ORDER', `Hãy hoàn thành màn ${level - 1} trước.`);
    throw new AppError('CHALLENGE_LOCKED', `Hãy hoàn thành thử thách ${stage - 1} của màn ${level} trước.`);
  }
}

/** Xem một minigame đã bắt đầu (không tạo mới) */
export async function getChallenge(user: User, runId: string, level: number, stage: number): Promise<ChallengeView | ChallengeSummary> {
  defOrThrow(level, stage);
  const run = await loadOwnedRun(user, runId);
  const p = await loadProgress(run.id, level, stage);
  if (p) return toView(run.id, level, stage, p);
  const progress = await prisma.challengeProgress.findMany({ where: { runId: run.id }, select: { level: true, stage: true, status: true, solveMs: true } });
  return summarize(level, stage, computeStatuses(progress).get(ord(level, stage))!);
}

/**
 * Bắt đầu minigame (idempotent): sinh puzzle từ seed CSPRNG NGOÀI transaction (tốn CPU),
 * rồi ghi puzzle + tiến độ trong transaction có khóa lượt chơi. Bấm nhiều lần → trả về cùng puzzle.
 */
export async function startChallenge(user: User, runId: string, level: number, stage: number, now: Date, session: { captchaAt: Date | null } | null): Promise<ChallengeView> {
  const def = defOrThrow(level, stage);
  const campaign = await getCampaign();
  assertAccepting(campaign, now);
  const run = await loadOwnedRun(user, runId);
  if (!(OPEN_RUN_STATUSES as readonly string[]).includes(run.status)) throw new AppError('NOT_FOUND', 'Lượt chơi này đã kết thúc.');
  const existing = await loadProgress(run.id, level, stage);
  if (existing) return toView(run.id, level, stage, existing);
  await assertAccessible(run.id, level, stage);
  const participant = await prisma.campaignUser.findUnique({ where: { campaignId_userId: { campaignId: campaign.id, userId: user.id } }, select: { riskScore: true, status: true } });
  if (participant?.status === 'BLOCKED') throw new AppError('ACCOUNT_BLOCKED', 'Tài khoản đang bị tạm khóa tham gia.');
  assertCaptcha(participant?.riskScore ?? 0, session, now);

  const engine = getEngine(def.engine);
  const seed = randomBytes(24).toString('base64url');
  const g = engine.generate({ engine: def.engine, variant: def.variant, size: def.size, params: def.params }, seed);
  if (!engine.isPublicData(g.publicData)) throw new Error(`engine ${def.engine} produced invalid public data`);
  const verify = engine.check(g.publicData, g.solution);
  if (!verify.solved) throw new Error(`engine ${def.engine} produced an unsolvable puzzle`); // mọi puzzle phát ra PHẢI có lời giải

  await withTx(async (tx) => {
    const locked = await lockRun(tx, run.id, user.id);
    if (!locked) throw new AppError('NOT_FOUND', 'Không tìm thấy lượt chơi.');
    const again = await tx.challengeProgress.findUnique({ where: { runId_level_stage: { runId: run.id, level, stage } }, select: { id: true } });
    if (again) return;
    const puzzle = await tx.puzzleInstance.create({
      data: {
        runId: run.id,
        level,
        stage,
        engine: def.engine,
        variant: def.variant,
        size: def.size,
        publicJson: g.publicData as object,
        solutionJson: g.solution,
        rulesVersion: RULES_VERSION,
        difficultyVersion: DIFFICULTY_VERSION,
        seedInternal: seed,
        metricsJson: g.metrics as object,
        generatorSource: g.source,
      },
    });
    await tx.challengeProgress.create({ data: { runId: run.id, level, stage, engine: def.engine, puzzleInstanceId: puzzle.id, startedAt: now } });
    await track(tx, 'challenge_started', `${run.id}:${level}:${stage}`, user.id, { level, stage, engine: def.engine });
  });
  const p = await loadProgress(run.id, level, stage);
  return toView(run.id, level, stage, p!);
}

function validState(def: ChallengeDef, publicData: unknown, state: unknown): number[] {
  const engine = getEngine(def.engine);
  if (!engine.isPublicData(publicData)) throw new Error('stored public data invalid');
  if (!stateInDomain(state, engine.stateDomain(publicData))) throw new AppError('INVALID_SUBMISSION', 'Trạng thái bảng không hợp lệ.');
  return state;
}

/** Tự động lưu tiến độ (không cấp điểm). reset=true → chơi lại từ đầu minigame hiện tại (cùng puzzle). */
export async function saveChallengeProgress(user: User, runId: string, level: number, stage: number, state: unknown, opts: { reset?: boolean; moves?: number }): Promise<{ saved: boolean; state: number[] }> {
  const run = await loadOwnedRun(user, runId);
  const p = await prisma.challengeProgress.findUnique({ where: { runId_level_stage: { runId: run.id, level, stage } }, include: { puzzle: { select: { publicJson: true, engine: true, variant: true, size: true } } } });
  if (!p) throw new AppError('CHALLENGE_NOT_STARTED', 'Thử thách chưa bắt đầu.');
  const def = effectiveDef(defOrThrow(level, stage), p.puzzle);
  if (p.status === 'COMPLETED') return { saved: false, state: (p.state as number[] | null) ?? [] };
  const engine = getEngine(def.engine);
  const next = opts.reset ? engine.initialState(p.puzzle.publicJson) : validState(def, p.puzzle.publicJson, state);
  await prisma.challengeProgress.updateMany({
    where: { id: p.id, status: 'IN_PROGRESS' },
    data: {
      state: next,
      stateUpdatedAt: new Date(),
      saveCount: { increment: 1 },
      ...(opts.reset ? { resetCount: { increment: 1 } } : {}),
      ...(typeof opts.moves === 'number' ? { clientMoves: opts.moves } : {}),
    },
  });
  return { saved: true, state: next };
}

export interface SubmitResult {
  solved: boolean;
  alreadyCompleted: boolean;
  pointsAwarded: number;
  feedback?: CheckResult['feedback'];
  run: RunEvaluation | null;
  levelCompleted: boolean;
  next: { level: number; stage: number } | null;
}

function nextOf(level: number, stage: number): { level: number; stage: number } | null {
  if (stage < POINTS.challengesPerLevel) return { level, stage: stage + 1 };
  if (level < LEVELS.length) return { level: level + 1, stage: 1 };
  return null;
}

/**
 * Nộp lời giải. Server đọc puzzle đã lưu, kiểm tra miền giá trị rồi `engine.check()`.
 * Đúng → COMPLETED + ledger +30 (unique run:level:stage) + đánh giá mốc, trong MỘT transaction.
 * Nộp lại / đồng thời → không cộng điểm lần hai (unique + khóa hàng).
 */
export async function submitChallenge(user: User, runId: string, level: number, stage: number, state: unknown, now: Date, session: { captchaAt: Date | null } | null, moves?: number): Promise<SubmitResult> {
  let def = defOrThrow(level, stage);
  const campaign = await getCampaign();
  assertAccepting(campaign, now);
  const run = await loadOwnedRun(user, runId);

  const result = await withTx(async (tx) => {
    const fresh = await tx.campaign.findUniqueOrThrow({ where: { id: campaign.id } });
    assertAccepting(fresh, now);
    const participant = await lockParticipant(tx, campaign.id, user.id);
    if (!participant) throw new AppError('AUTH_REQUIRED', 'Vui lòng đăng nhập lại.');
    if (participant.status === 'BLOCKED') throw new AppError('ACCOUNT_BLOCKED', 'Tài khoản đang bị tạm khóa tham gia.');
    const lockedRun = await lockRun(tx, run.id, user.id);
    if (!lockedRun) throw new AppError('NOT_FOUND', 'Không tìm thấy lượt chơi.');

    const p = await tx.challengeProgress.findUnique({ where: { runId_level_stage: { runId: run.id, level, stage } }, include: { puzzle: { select: { publicJson: true, engine: true, variant: true, size: true } } } });
    if (!p) throw new AppError('CHALLENGE_NOT_STARTED', 'Thử thách chưa bắt đầu.');
    def = effectiveDef(def, p.puzzle);
    if (p.status === 'COMPLETED') return { solved: true, alreadyCompleted: true, pointsAwarded: 0, run: null, solveMs: p.solveMs ?? 0, saveCount: p.saveCount };
    if (!(OPEN_RUN_STATUSES as readonly string[]).includes(lockedRun.status)) throw new AppError('NOT_FOUND', 'Lượt chơi này đã kết thúc.');
    const cu = await tx.campaignUser.findUnique({ where: { campaignId_userId: { campaignId: campaign.id, userId: user.id } }, select: { riskScore: true } });
    assertCaptcha(cu?.riskScore ?? 0, session, now);

    const valid = validState(def, p.puzzle.publicJson, state);
    const check = getEngine(def.engine).check(p.puzzle.publicJson, valid);
    await tx.challengeProgress.update({
      where: { id: p.id },
      data: { submitCount: { increment: 1 }, state: valid, stateUpdatedAt: now, ...(typeof moves === 'number' ? { clientMoves: moves } : {}) },
    });
    if (!check.solved) return { solved: false, alreadyCompleted: false, pointsAwarded: 0, run: null, feedback: check.feedback, solveMs: 0, saveCount: p.saveCount };

    const solveMs = Math.max(0, now.getTime() - p.startedAt.getTime());
    await tx.challengeProgress.update({ where: { id: p.id }, data: { status: 'COMPLETED', completedAt: now, solveMs } });
    await tx.pointEvent.create({
      data: { campaignId: campaign.id, userId: user.id, runId: run.id, sourceType: 'CHALLENGE_COMPLETE', sourceKey: challengeSourceKey(run.id, level, stage), points: POINTS.challengeComplete },
    });
    const evaluation = await evaluateRun(tx, { campaignId: campaign.id, userId: user.id, runId: run.id, redeemUntil: campaign.redeemUntil, participantStatus: participant.status });
    await audit(tx, { actorType: 'USER', actorId: user.id, action: 'CHALLENGE_COMPLETED', entityType: 'run', entityId: run.id, after: { level, stage, engine: def.engine, solveMs, score: evaluation.score } });
    await track(tx, 'challenge_completed', `${run.id}:${level}:${stage}`, user.id, { level, stage, solveMs });
    return { solved: true, alreadyCompleted: false, pointsAwarded: POINTS.challengeComplete, run: evaluation, solveMs, saveCount: p.saveCount };
  });

  const levelCompleted = result.solved && !result.alreadyCompleted && stage === POINTS.challengesPerLevel;
  if (result.solved && !result.alreadyCompleted) {
    // Tín hiệu chơi bằng bot: chỉ GHI NHẬN để rà soát (trọng số thấp, có trần) — không từ chối kết quả, không trừ điểm
    const floor = fastSolveFloorMs(def.engine, def.size);
    const key = `${run.id}:${level}:${stage}`;
    if (result.solveMs < floor) {
      await recordSignal(prisma, { campaignId: campaign.id, userId: user.id, kind: 'FAST_SOLVE', dedupeKey: key, details: { level, stage, solveMs: result.solveMs, floorMs: floor } }).catch(() => undefined);
    }
    if (result.saveCount === 0 && def.size * def.size >= 36) {
      await recordSignal(prisma, { campaignId: campaign.id, userId: user.id, kind: 'NO_INTERACTION', dedupeKey: key, details: { level, stage } }).catch(() => undefined);
    }
    if (levelCompleted && level === REFERRAL.qualifyingLevels) {
      // Referral: người được mời hoàn thành đủ các màn đầu (REFERRAL.qualifyingLevels) → xét đủ điều kiện (transaction riêng, idempotent, có đối soát lại)
      await tryQualifyReferralForInvitee(user.id, now).catch((e) => console.error('[referral] qualify failed, will reconcile later', e instanceof Error ? e.message : e));
    }
  }
  return {
    solved: result.solved,
    alreadyCompleted: result.alreadyCompleted,
    pointsAwarded: result.pointsAwarded,
    feedback: 'feedback' in result ? result.feedback : undefined,
    run: result.run,
    levelCompleted,
    next: result.solved ? nextOf(level, stage) : null,
  };
}

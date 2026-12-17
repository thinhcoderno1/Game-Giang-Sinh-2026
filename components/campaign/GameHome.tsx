'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, BookOpen, Gift, Info, ScrollText, ShieldCheck, Ticket, Trophy, Users, Vault } from 'lucide-react';
import { LEVELS, POINTS, REFERRAL } from '@/lib/campaign/definition';
import type { LevelSummary } from '@/lib/services/challenges';
import type { Dashboard } from '@/lib/services/dashboard';
import { Dato } from '@/components/brand/Dato';
import { JourneyMap, LevelSheet } from './JourneyMap';
import { MilestoneTrack } from './MilestoneTrack';
import { Onboarding } from './Onboarding';
import { StartRunButton } from './StartRunButton';
import { VerifyNotice } from './VerifyNotice';

/** Bản đồ xem trước khi chưa có lượt chơi — mọi minigame khóa, dữ liệu lấy từ definition.ts */
function previewLevels(): LevelSummary[] {
  return LEVELS.map((l) => ({
    level: l.level,
    name: l.name,
    difficulty: l.difficulty,
    targetMinutes: l.targetMinutes,
    story: l.story,
    status: 'LOCKED',
    completed: 0,
    challenges: l.challenges.map((c) => ({ level: l.level, stage: c.stage, engine: c.engine, variant: c.variant, size: c.size, name: c.name, hint: c.hint, status: 'LOCKED', solveMs: null })),
  }));
}

const RUN_STATUS_VI: Record<string, string> = {
  FINAL_CLAIMED: 'Đã mở kho quà',
  ALL_LEVELS_COMPLETED: `Đã xong ${POINTS.totalChallenges} minigame`,
  FINAL_ELIGIBLE: 'Đủ điều kiện mở kho quà',
  EXPIRED: 'Hết hạn',
  ACTIVE: 'Đang chơi',
};

export function GameHome({ d }: { d: Dashboard }) {
  const [onboarded, setOnboarded] = useState(d.user.onboarded);
  const [openLevel, setOpenLevel] = useState<number | null>(null);
  const run = d.currentRun;
  const levels = run?.levels ?? previewLevels();
  const sheetLevel = openLevel !== null ? levels.find((l) => l.level === openLevel) : undefined;
  const canPlay = d.status.accepting && d.user.verified && d.user.participantStatus !== 'BLOCKED';
  const blockedReason = !d.status.accepting ? (d.status.reason ?? 'Chương trình chưa mở.') : !d.user.verified ? 'Tài khoản chưa được kích hoạt' : 'Tài khoản đang tạm khóa tham gia';
  const nextLevel = run?.next ? levels[run.next.level - 1] : undefined;
  const nextChallenge = run?.next ? nextLevel?.challenges[run.next.stage - 1] : undefined;
  const ref = d.referral;

  if (!onboarded) return <Onboarding mode="first" onDone={() => setOnboarded(true)} />;

  return (
    <>
      {d.user.verificationIssue && (
        <div className="g-banner g-banner--warn mb-4" role="alert">
          <Info size={18} aria-hidden className="shrink-0" />
          <div>
            <p className="font-bold">{d.user.verificationIssue.message}</p>
            <p className="mt-0.5 text-sm text-mist">
              <a className="underline" href="https://support.interdata.vn/" target="_blank" rel="noopener noreferrer">
                Liên hệ hỗ trợ InterData
              </a>
            </p>
          </div>
        </div>
      )}
      {!d.user.verificationIssue && !d.user.identityVerified && <VerifyNotice returnTo="/game" reason="nhận quà và để lượt mời bạn bè được tính" />}
      {d.status.reason && (
        <div className="g-banner mb-4" role="status">
          <Info size={18} aria-hidden className="shrink-0" />
          <div>
            <p className="font-semibold">{d.status.reason}</p>
            {d.status.phase === 'ENDED' && <p className="mt-0.5 text-sm text-mist">Bạn vẫn có thể xem và sử dụng quà trong Kho quà đến hết hạn sử dụng.</p>}
          </div>
        </div>
      )}
      {d.user.participantStatus === 'REVIEW' && (
        <div className="g-banner mb-4" role="status">
          <ShieldCheck size={18} aria-hidden className="shrink-0 text-signal" />
          <p className="text-sm">
            Tài khoản của bạn đang được InterData xác minh an toàn — bạn vẫn chơi bình thường. Quà cột mốc được ghi nhận với trạng thái “Đang xác minh”; kho quà cuối sẽ mở sau khi xác minh xong.
          </p>
        </div>
      )}

      {/* Thẻ nhiệm vụ: hành động chính */}
      <section className="g-mission mb-4" aria-labelledby="mission-title">
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{run ? `Lượt #${run.runNumber}` : d.runs.used > 0 ? 'Lượt mới' : 'Sẵn sàng xuất phát'}</p>
          {run && run.next && nextLevel && nextChallenge ? (
            <>
              <h1 id="mission-title" className="section-title mt-2 text-2xl sm:text-3xl">
                Màn {nextLevel.level}: {nextLevel.name}
              </h1>
              <p className="mt-0.5 text-sm text-mist">
                Tiếp theo: minigame {nextChallenge.stage}/{POINTS.challengesPerLevel} · {nextChallenge.name}
              </p>
            </>
          ) : run && run.finalEligible ? (
            <>
              <h1 id="mission-title" className="section-title mt-2 text-2xl sm:text-3xl">
                Bạn đã hoàn thành {POINTS.totalChallenges}/{POINTS.totalChallenges} minigame!
              </h1>
              <p className="mt-0.5 text-sm text-mist">Kho quà cuối của lượt này đã mở khóa.</p>
            </>
          ) : run ? (
            <h1 id="mission-title" className="section-title mt-2 text-2xl sm:text-3xl">
              Lượt #{run.runNumber}: {run.challengesCompleted}/{POINTS.totalChallenges} minigame
            </h1>
          ) : !d.status.accepting && d.runs.used === 0 ? (
            <>
              <h1 id="mission-title" className="section-title mt-2 text-2xl sm:text-3xl">
                {d.status.phase === 'ENDED' || d.status.state === 'ENDED' ? 'Chương trình đã kết thúc' : 'Hành trình sắp bắt đầu'}
              </h1>
              <p className="mt-0.5 text-sm text-mist">{d.status.reason ?? 'Chương trình chưa mở.'} Bạn đã có tài khoản — quay lại khi chương trình mở để nhận lượt chơi.</p>
            </>
          ) : d.runs.available > 0 ? (
            <>
              <h1 id="mission-title" className="section-title mt-2 text-2xl sm:text-3xl">
                {LEVELS.length} màn · {POINTS.totalChallenges} thử thách đang chờ bạn
              </h1>
              <p className="mt-0.5 text-sm text-mist">Lượt chơi chỉ được tính khi bạn bấm “Bắt đầu lượt chơi”.</p>
            </>
          ) : (
            <>
              <h1 id="mission-title" className="section-title mt-2 text-2xl sm:text-3xl">
                Bạn đã dùng hết lượt chơi
              </h1>
              <p className="mt-0.5 text-sm text-mist">{REFERRAL.message} — mỗi lượt mới là bộ thử thách hoàn toàn mới.</p>
            </>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {run && run.next ? (
            canPlay ? (
              <Link href={`/game/${run.runId}/${run.next.level}/${run.next.stage}`} className="btn btn-primary btn-hero w-full sm:w-auto">
                {nextChallenge?.status === 'IN_PROGRESS' ? 'Tiếp tục chơi' : 'Chơi tiếp'} <ArrowRight size={20} aria-hidden />
              </Link>
            ) : (
              <span className="text-sm text-fog">{blockedReason}</span>
            )
          ) : run && run.finalEligible ? (
            <Link href={`/game/${run.runId}/treasure`} className="btn btn-gold btn-hero w-full sm:w-auto">
              <Vault size={20} aria-hidden /> Mở kho quà cuối
            </Link>
          ) : !run && d.runs.available > 0 ? (
            <StartRunButton label={d.runs.used > 0 ? 'Bắt đầu lượt tiếp theo' : 'Bắt đầu lượt chơi'} disabled={!canPlay} />
          ) : !run ? (
            <Link href="/invite" className="btn btn-primary btn-hero w-full sm:w-auto">
              <Users size={20} aria-hidden /> Mời bạn nhận thêm lượt
            </Link>
          ) : null}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
        <section className="rack overflow-hidden p-0" aria-labelledby="map-title">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-5">
            <h2 id="map-title" className="text-lg font-bold">
              Bản đồ hành trình
            </h2>
            <Link href="/game/tutorial" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-signal hover:underline">
              <BookOpen size={16} aria-hidden /> Xem lại hướng dẫn
            </Link>
          </div>
          <JourneyMap levels={levels} next={run?.next ?? null} hasRun={!!run} finalEligible={!!run?.finalEligible} runId={run?.runId ?? null} onOpenLevel={setOpenLevel} />
        </section>

        <div className="space-y-4">
          <section className="rack p-4 sm:p-5" aria-labelledby="pts-title">
            <h2 id="pts-title" className="rack-label">
              Điểm lượt {run ? `#${run.runNumber}` : ''}
            </h2>
            <div className="mt-2">
              <MilestoneTrack milestones={d.milestones} score={run?.score ?? 0} done={run?.challengesCompleted ?? 0} hasRun={!!run} />
            </div>
          </section>

          <section className="rack p-4 sm:p-5" aria-labelledby="vault-title">
            <div className="flex items-center gap-3">
              <span className={`g-vault-mini ${run?.finalEligible ? 'is-open' : ''}`} aria-hidden>
                <Vault size={24} />
              </span>
              <div className="min-w-0">
                <h2 id="vault-title" className="font-bold">
                  Kho quà cuối
                </h2>
                <p className="text-xs text-mist">
                  {run?.finalEligible
                    ? 'Đã mở khóa cho lượt này — mỗi lượt đủ điều kiện nhận 1 phần quà.'
                    : `Cần ${POINTS.finalThreshold} điểm và đủ ${POINTS.totalChallenges}/${POINTS.totalChallenges} minigame trong cùng một lượt.`}
                </p>
              </div>
            </div>
            {run?.finalEligible ? (
              <Link href={`/game/${run.runId}/treasure`} className="btn btn-gold mt-3 w-full">
                Mở kho quà cuối
              </Link>
            ) : (
              <div className="g-track g-track--thin mt-3" aria-hidden>
                <div className="g-track-fill" style={{ width: `${((run?.challengesCompleted ?? 0) / POINTS.totalChallenges) * 100}%` }} />
              </div>
            )}
          </section>

          <section className="rack p-4 sm:p-5" aria-labelledby="runs-title">
            <h2 id="runs-title" className="rack-label">
              Lượt chơi & mời bạn
            </h2>
            <div className="mt-2 flex items-center gap-3">
              <Ticket size={28} className="text-signal" aria-hidden />
              <p>
                <span className="text-2xl font-extrabold tabular-nums">{d.runs.available}</span> <span className="text-mist">lượt còn lại</span>
                <span className="block text-xs text-fog">
                  Đã dùng {d.runs.used}/{d.runs.total}
                  {d.runs.fromReferral > 0 ? ` · ${d.runs.fromReferral} lượt từ mời bạn` : ''}
                  {run ? ` · đang chơi lượt #${run.runNumber}` : ''}
                </span>
              </p>
            </div>
            <p className="mt-3 text-sm font-semibold">{REFERRAL.message}</p>
            <div className="mt-2 flex items-center gap-3">
              <div className="g-ref-dots flex-1" aria-hidden>
                {Array.from({ length: ref.perExtraRun }, (_, k) => (
                  <span key={k} className={k < ref.progressToNext ? 'is-on' : ''} />
                ))}
              </div>
              <span className="text-sm font-bold tabular-nums">
                {ref.progressToNext}/{ref.perExtraRun}
              </span>
            </div>
            <p className="mt-1 text-xs text-fog">
              Hợp lệ {ref.qualified} · Đang chờ {ref.pending} · Đang xác minh {ref.review}
            </p>
            <Link href="/invite" className="btn btn-secondary mt-3 w-full">
              <Users size={16} aria-hidden /> Mời bạn bè
            </Link>
          </section>

          <Link href="/rewards" className="rack flex items-center gap-3 p-4 hover:border-gold-400/60 sm:p-5">
            <Gift size={26} className="text-gold-400" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Kho quà của tôi</span>
              <span className="block text-xs text-mist">
                {d.rewardCounts.total} quà · {d.rewardCounts.available} chưa dùng{d.rewardCounts.review ? ` · ${d.rewardCounts.review} đang xác minh` : ''}
              </span>
            </span>
            <ArrowRight size={18} className="text-fog" aria-hidden />
          </Link>

          <details className="rack p-4 text-sm sm:p-5">
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
              <BookOpen size={16} className="text-gold-400" aria-hidden /> Cách chơi
            </summary>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-mist">
              <li>
                {LEVELS.length} màn × {POINTS.challengesPerLevel} minigame. Chơi theo thứ tự; màn sau mở khi xong cả {POINTS.challengesPerLevel} minigame của màn trước.
              </li>
              <li>
                Mỗi minigame hoàn thành +{POINTS.challengeComplete} điểm (tối đa {POINTS.maxPerRun} điểm/lượt). Máy chủ chấm kết quả.
              </li>
              <li>Không giới hạn thời gian, chơi lại minigame không tốn lượt, tiến độ tự lưu.</li>
              <li>
                Đủ {POINTS.finalThreshold} điểm và {POINTS.totalChallenges}/{POINTS.totalChallenges} minigame → mở kho quà cuối (1 phần quà/lượt).
              </li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/rules" className="btn btn-secondary !min-h-11 text-sm">
                <ScrollText size={16} aria-hidden /> Thể lệ đầy đủ
              </Link>
              <Link href="/game/tutorial" className="btn btn-ghost !min-h-11 text-sm">
                Xem lại hướng dẫn
              </Link>
            </div>
          </details>

          {d.completedRuns.length > 0 && (
            <section className="rack p-4 sm:p-5">
              <h2 className="rack-label">Lượt đã chơi</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {d.completedRuns.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <Trophy size={16} className="text-gold-400" aria-hidden /> Lượt #{r.runNumber}
                    </span>
                    <span className="text-right text-mist">{r.finalReward ?? RUN_STATUS_VI[r.status] ?? r.status}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="hidden justify-center pt-2 lg:flex" aria-hidden>
            <Dato kind="def" pose="idle" size={120} />
          </div>
        </div>
      </div>

      {sheetLevel && <LevelSheet level={sheetLevel} runId={run?.runId ?? null} canPlay={canPlay} blockedReason={blockedReason} onClose={() => setOpenLevel(null)} />}
    </>
  );
}

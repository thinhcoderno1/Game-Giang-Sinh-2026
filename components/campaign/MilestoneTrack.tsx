import { Check, Crown, Gem, Gift, Lock, Medal, Trophy } from 'lucide-react';
import { FINAL_REWARDS, POINTS } from '@/lib/campaign/definition';
import type { Dashboard } from '@/lib/services/dashboard';

const ICON = { BRONZE: Medal, SILVER: Gift, GOLD: Trophy, DIAMOND: Gem, LEGENDARY: Crown } as const;

/** Tên quà đầy đủ (không cắt), phần giá trị ("giảm 20%", "+3 tháng sử dụng") tô nổi bật */
function PrizeLabel({ name }: { name: string }) {
  const parts = name.split(/(giảm \d+%|\+ ?\d+ tháng sử dụng|\+ ?\d+GB SSD|FREE 3 tháng)/i);
  return (
    <>
      {parts.map((p, i) => (i % 2 === 1 ? <b key={i} className="g-ms-value">{p}</b> : p))}
    </>
  );
}

/**
 * Thanh điểm lượt 0 → 240 với các mốc. Mốc quà (30/90/150/180) nhận 1 lần / TÀI KHOẢN → "Đã nhận" kể cả ở lượt sau.
 * Mốc cuối (240 + 8/8 màn) mở kho quà của lượt hiện tại.
 */
export function MilestoneTrack({ milestones, score, done, hasRun }: { milestones: Dashboard['milestones']; score: number; done: number; hasRun: boolean }) {
  const max = POINTS.maxPerRun;
  const pct = Math.min(100, (score / max) * 100);
  return (
    <div>
      <div className="flex items-end justify-between gap-2">
        <p className="text-3xl font-extrabold tabular-nums text-quest-amber">
          {score}
          <span className="text-base font-bold text-quest-muted">/{max}</span>
        </p>
        <p className="text-right text-xs text-quest-muted">
          {hasRun ? (
            <>
              {done}/{POINTS.totalChallenges} màn
            </>
          ) : (
            'Chưa bắt đầu lượt'
          )}
        </p>
      </div>
      <div className="g-track mt-3" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={score} aria-label={`Điểm lượt hiện tại: ${score} trên ${max}`}>
        <div className="g-track-fill" style={{ width: `${pct}%` }} />
        {milestones.map((m) => {
          const ok = m.requiresAllLevels ? m.reachedThisRun : m.claimed;
          return <span key={m.key} className={`g-track-tick ${ok ? 'is-on' : ''}`} style={{ left: `${(m.points / max) * 100}%` }} aria-hidden />;
        })}
      </div>
      <ul className="mt-4 space-y-2">
        {milestones.map((m) => {
          const Icon = ICON[m.key as keyof typeof ICON] ?? Gift;
          const ok = m.requiresAllLevels ? m.reachedThisRun : m.claimed;
          const status = m.requiresAllLevels ? (m.reachedThisRun ? 'Đã mở' : `Cần ${m.points} điểm + ${POINTS.totalChallenges}/${POINTS.totalChallenges} màn`) : m.claimed ? 'Đã nhận' : `Đạt ${m.points} điểm để nhận`;
          return (
            <li key={m.key} className={`g-ms ${ok ? 'is-on' : ''} ${m.requiresAllLevels ? 'is-final' : ''}`}>
              <span className="g-ms-icon" aria-hidden>
                <Icon size={16} />
              </span>
              <span className="g-ms-pts">{m.points}</span>
              <span className="min-w-0 flex-1">
                <span className="g-ms-name">{m.requiresAllLevels ? 'Mở kho quà cuối' : <PrizeLabel name={m.name} />}</span>
                <span className="g-ms-status">
                  {ok ? <Check size={12} aria-hidden /> : <Lock size={11} aria-hidden />} {status}
                </span>
              </span>
              {m.requiresAllLevels && (
                <div className="g-ms-final">
                  <span className="g-ms-teaser">Cơ hội trúng 1 trong các phần quà dưới đây:</span>
                  {/* Danh sách quà cuối — KHÔNG hiển thị số lượng (quyết định 17/12/2026) */}
                  <ul className="g-ms-prizes" aria-label="Các phần quà trong kho quà cuối">
                    {FINAL_REWARDS.map((r) => (
                      <li key={r.code}>
                        <Gift size={12} aria-hidden />
                        <span>
                          <PrizeLabel name={r.name} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-quest-muted">Quà cột mốc nhận một lần cho mỗi tài khoản trong toàn chương trình.</p>
    </div>
  );
}

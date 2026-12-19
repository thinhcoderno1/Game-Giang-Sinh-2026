'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LEVELS, REFERRAL } from '@/lib/campaign/definition';
import { api } from '@/lib/client/api';
import { useToast } from '@/components/ui/Toast';

interface Props {
  now: string;
  clock: { fixedNow: string | null; offsetMs: string } | null;
  campaignState: string;
  loggedIn: boolean;
  inventory: { code: string; name: string; quantity: number; remaining: number }[];
  finalCodes: { code: string; name: string }[];
  runs: { id: string; runNumber: number; status: string }[];
}

const PRESETS = [
  { l: 'Trước sự kiện (17/12 20:00)', v: '2026-12-17T20:00:00+07:00' },
  ...['18', '19', '20', '21', '22', '23', '24', '25'].map((d, i) => ({ l: `Ngày ${i + 1} (${d}/12 09:00)`, v: `2026-12-${d}T09:00:00+07:00` })),
  { l: '25/12 23:59:30', v: '2026-12-25T23:59:30+07:00' },
  { l: 'Hết sự kiện (26/12 00:01)', v: '2026-12-26T00:01:00+07:00' },
];

export function DevPanel(p: Props) {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState('');
  const [refCount, setRefCount] = useState<number>(REFERRAL.perExtraRun);
  const [claimRun, setClaimRun] = useState(p.runs[0]?.id ?? '');
  const [claimCode, setClaimCode] = useState(p.finalCodes[0]?.code ?? '');
  const [skipLevel, setSkipLevel] = useState(1);
  const [skipStage, setSkipStage] = useState(1);

  const run = async (body: Record<string, unknown>, msg: string) => {
    setBusy(true);
    const r = await api<{ runId?: string; created?: number; reward?: { name: string } }>('/api/dev/tools', { method: 'POST', body });
    setBusy(false);
    if (!r.ok) return toast(r.error.message, 'error');
    toast(r.data.reward ? `${msg}: ${r.data.reward.name}` : msg, 'success');
    if (body.action === 'skipTo' && r.data.runId) return router.push(`/game/${r.data.runId}/${skipLevel}/${skipStage}`);
    if (body.action === 'eligibleRun' && r.data.runId) return router.push(`/game/${r.data.runId}/treasure`);
    router.refresh();
  };

  const box = 'rack p-4';
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className={box}>
        <h2 className="font-bold">Đồng hồ giả lập</h2>
        <p className="mt-1 text-sm text-mist">
          Giờ server đang dùng: <b className="text-gold-300">{new Date(p.now).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</b>
          {p.clock?.fixedNow ? ' (cố định)' : p.clock && p.clock.offsetMs !== '0' ? ` (lệch ${p.clock.offsetMs}ms)` : ' (giờ thật)'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {PRESETS.map((x) => (
            <button key={x.v} disabled={busy} className="btn btn-ghost !min-h-9 text-xs" onClick={() => run({ action: 'clock', fixedNow: x.v }, `Đã đặt giờ: ${x.l}`)}>{x.l}</button>
          ))}
          <button disabled={busy} className="btn btn-secondary !min-h-9 text-xs" onClick={() => run({ action: 'clock', fixedNow: null, offsetMs: 0 }, 'Đã về giờ thật')}>Giờ thật</button>
        </div>
        <div className="mt-3 flex gap-2">
          <input aria-label="Thời gian tùy chọn" className="flex-1 rounded-lg border border-signal/20 bg-night-950 px-2 text-sm" placeholder="2026-12-24T23:59:00+07:00" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <button disabled={busy || !custom} className="btn btn-primary !min-h-9 text-sm" onClick={() => run({ action: 'clock', fixedNow: custom }, 'Đã đặt giờ')}>Đặt</button>
        </div>
        <p className="mt-2 text-xs text-fog">V2 không khóa màn theo ngày — đồng hồ chỉ ảnh hưởng thời gian mở/đóng chương trình.</p>
      </section>

      <section className={box}>
        <h2 className="font-bold">Chiến dịch</h2>
        <p className="mt-1 text-sm text-mist">Trạng thái: <b>{p.campaignState}</b></p>
        <div className="mt-3 flex gap-2">
          <button disabled={busy} className="btn btn-go !min-h-9 text-sm" onClick={() => run({ action: 'campaignState', state: 'ACTIVE' }, 'ACTIVE')}>Kích hoạt</button>
          <button disabled={busy} className="btn btn-danger !min-h-9 text-sm" onClick={() => run({ action: 'campaignState', state: 'PAUSED' }, 'PAUSED')}>Tạm dừng</button>
        </div>
        <h3 className="mt-5 font-semibold">Reset dữ liệu thử nghiệm</h3>
        <p className="text-xs text-fog">Xóa người chơi, điểm, quà, referral, phiên đăng nhập trên DB dev. Giữ tài khoản giả lập, admin và đồng hồ.</p>
        <button
          disabled={busy}
          className="btn btn-danger mt-2 !min-h-9 text-sm"
          onClick={() => {
            if (window.confirm('Xóa toàn bộ dữ liệu chơi thử trên DB dev?')) void run({ action: 'reset', confirm: 'RESET' }, 'Đã reset — hãy đăng nhập lại');
          }}
        >
          Reset dữ liệu
        </button>
      </section>

      <section className={box}>
        <h2 className="font-bold">Tồn kho quà giới hạn (dev)</h2>
        <ul className="mt-2 space-y-1.5 text-sm">
          {p.inventory.map((i) => (
            <li key={i.code} className="flex items-center gap-2">
              <span className="flex-1 truncate" title={i.name}>{i.name}</span>
              <span className="tabular-nums text-mist">{i.remaining}/{i.quantity}</span>
              <button disabled={busy} className="btn btn-ghost !min-h-8 !px-2 text-xs" onClick={() => run({ action: 'inventory', code: i.code, remaining: 0 }, `${i.code} hết suất`)}>Hết</button>
              <button disabled={busy} className="btn btn-ghost !min-h-8 !px-2 text-xs" onClick={() => run({ action: 'inventory', code: i.code, remaining: i.quantity }, `${i.code} đầy`)}>Đầy</button>
            </li>
          ))}
        </ul>
      </section>

      <section className={box}>
        <h2 className="font-bold">Người chơi hiện tại</h2>
        {!p.loggedIn ? (
          <p className="mt-2 text-sm text-mist">Đăng nhập bằng tài khoản giả lập để dùng các công cụ dưới đây.</p>
        ) : (
          <>
            <h3 className="mt-2 font-semibold">Giả lập bạn được mời</h3>
            <div className="mt-1 flex items-center gap-2">
              <input aria-label="Số bạn" type="number" min={1} max={30} value={refCount} onChange={(e) => setRefCount(Number(e.target.value))} className="w-20 rounded-lg border border-signal/20 bg-night-950 px-2 py-1.5" />
              <button disabled={busy} className="btn btn-secondary !min-h-9 text-sm" onClick={() => run({ action: 'referrals', count: refCount, completeLevel1: true }, `Đã tạo ${refCount} bạn hợp lệ`)}>Tạo + vượt {REFERRAL.qualifyingLevels} màn đầu</button>
              <button disabled={busy} className="btn btn-ghost !min-h-9 text-sm" onClick={() => run({ action: 'referrals', count: refCount, completeLevel1: false }, `Đã tạo ${refCount} bạn chưa vượt màn`)}>Chỉ tạo</button>
            </div>
            <h3 className="mt-4 font-semibold">Nhảy tới minigame</h3>
            <p className="text-xs text-fog">Hoàn thành nhanh mọi minigame trước vị trí chọn (qua service thật) rồi mở minigame đó. Dùng lượt đang mở, hoặc tiêu 1 lượt trống.</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <select aria-label="Màn" value={skipLevel} onChange={(e) => setSkipLevel(Number(e.target.value))} className="rounded-lg border border-signal/20 bg-night-950 px-2 py-1.5 text-sm">
                {LEVELS.map((l) => <option key={l.level} value={l.level}>Màn {l.level} · {l.name}</option>)}
              </select>
              <select aria-label="Minigame" value={skipStage} onChange={(e) => setSkipStage(Number(e.target.value))} className="rounded-lg border border-signal/20 bg-night-950 px-2 py-1.5 text-sm">
                {(LEVELS[skipLevel - 1]?.challenges ?? []).map((c) => <option key={c.stage} value={c.stage}>{c.stage}. {c.name} ({c.engine} {c.size}×{c.size})</option>)}
              </select>
              <button disabled={busy} className="btn btn-secondary !min-h-9 text-sm" onClick={() => run({ action: 'skipTo', level: skipLevel, stage: skipStage }, `Đã nhảy tới ${skipLevel}.${skipStage}`)}>Nhảy tới minigame</button>
            </div>
            <h3 className="mt-4 font-semibold">Lượt đủ điều kiện kho quà cuối</h3>
            <p className="text-xs text-fog">Giải đủ 8 màn bằng lời giải đã lưu, nộp qua service thật (dùng lượt đang mở, hoặc tiêu 1 lượt trống).</p>
            <button disabled={busy} className="btn btn-secondary mt-1 !min-h-9 text-sm" onClick={() => run({ action: 'eligibleRun' }, 'Đã tạo lượt đủ điều kiện')}>Tạo lượt 240 điểm (24/24)</button>
            <h3 className="mt-4 font-semibold">Mở kho quà cuối với kết quả chỉ định</h3>
            <div className="mt-1 flex flex-wrap gap-2">
              <select aria-label="Lượt" value={claimRun} onChange={(e) => setClaimRun(e.target.value)} className="rounded-lg border border-signal/20 bg-night-950 px-2 py-1.5 text-sm">
                {p.runs.map((r) => <option key={r.id} value={r.id}>Lượt {r.runNumber} · {r.status}</option>)}
              </select>
              <select aria-label="Quà" value={claimCode} onChange={(e) => setClaimCode(e.target.value)} className="rounded-lg border border-signal/20 bg-night-950 px-2 py-1.5 text-sm">
                {p.finalCodes.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
              <button disabled={busy || !claimRun} className="btn btn-primary !min-h-9 text-sm" onClick={() => run({ action: 'forcedClaim', runId: claimRun, code: claimCode }, 'Đã mở')}>Mở</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

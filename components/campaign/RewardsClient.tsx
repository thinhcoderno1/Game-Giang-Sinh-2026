'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Crown, Gem, Gift, Sparkles } from 'lucide-react';
import { api } from '@/lib/client/api';
import { useToast } from '@/components/ui/Toast';
import { CopyButton } from './CopyButton';
import { verifyHref } from './VerifyNotice';

export interface RewardItem {
  id: string;
  name: string;
  tier: string;
  kind: string;
  source: string;
  status: string;
  conditions: string;
  grantedAt: string;
  expiresAt: string;
  voucherCode: string | null;
  /** SHARED = mã chung; UNIQUE = mã riêng; NONE = không dùng mã */
  codeMode: 'SHARED' | 'UNIQUE' | 'NONE';
  /** READY | LOCKED (cần xác minh) | PENDING (đang chuẩn bị mã) | NONE */
  codeStatus: 'READY' | 'LOCKED' | 'PENDING' | 'NONE';
  /** Quà cấp vào tài khoản Portal → cần email Portal + chờ InterData xác minh */
  needsPortal: boolean;
  redemption: { state: string; orderRef: string | null; portalEmail: string | null; updatedAt: string; operatorNote: string | null } | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STATE_VI: Record<string, string> = { PENDING: 'Chờ xử lý', VERIFIED: 'Đang xử lý', PROCESSING: 'Đang xử lý', REDEEMED: 'Đã sử dụng', REJECTED: 'Bị từ chối' };
/** Quà cấp vào Portal: KHÔNG bao giờ hiển thị "đã xác thực" trước khi nhân sự InterData xác minh */
const PORTAL_STATE_VI: Record<string, string> = { PENDING: 'Chờ xác minh tài khoản Portal', VERIFIED: 'Đã xác minh tài khoản Portal — đang cấp quà', PROCESSING: 'Đang cấp quà', REDEEMED: 'Đã cấp thưởng', REJECTED: 'Bị từ chối' };

const GROUPS = [
  { key: 'AVAILABLE', label: 'Chưa sử dụng' },
  { key: 'REVIEW', label: 'Đang xác minh' },
  { key: 'REDEEMING', label: 'Đang xử lý' },
  { key: 'REDEEMED', label: 'Đã sử dụng' },
  { key: 'EXPIRED', label: 'Hết hạn' },
  { key: 'OTHER', label: 'Khác' },
] as const;
const SOURCE_VI: Record<string, string> = { MILESTONE: 'Quà cột mốc', FINAL: 'Quà kho quà cuối' };
const TIER_STYLE: Record<string, { color: string; icon: typeof Gift; label: string }> = {
  LEGENDARY: { color: 'var(--color-tier-legendary)', icon: Crown, label: 'Legendary' },
  EPIC: { color: 'var(--color-tier-epic)', icon: Gem, label: 'Epic' },
  RARE: { color: 'var(--color-tier-rare)', icon: Sparkles, label: 'Rare' },
  COMMON: { color: 'var(--color-tier-common)', icon: Gift, label: 'Common' },
};
const fmt = (s: string) => new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function RewardsClient({ items, portalRegisterUrl, verified }: { items: RewardItem[]; portalRegisterUrl: string | null; verified: boolean }) {
  const [tab, setTab] = useState<(typeof GROUPS)[number]['key']>('AVAILABLE');
  const [redeeming, setRedeeming] = useState<RewardItem | null>(null);
  const [orderRef, setOrderRef] = useState('');
  const [note, setNote] = useState('');
  const [portalEmail, setPortalEmail] = useState('');
  const [emailErr, setEmailErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const groupOf = (s: string) => (['AVAILABLE', 'REVIEW', 'REDEEMING', 'REDEEMED', 'EXPIRED'].includes(s) ? s : 'OTHER');
  const counts = useMemo(() => Object.fromEntries(GROUPS.map((g) => [g.key, items.filter((i) => groupOf(i.status) === g.key).length])), [items]);
  const list = items.filter((i) => groupOf(i.status) === tab);

  const submit = async () => {
    if (!redeeming || busy) return;
    const pe = portalEmail.trim().toLowerCase();
    if (redeeming.needsPortal && !EMAIL_RE.test(pe)) {
      setEmailErr(pe ? 'Email không đúng định dạng.' : 'Vui lòng nhập email tài khoản Portal InterData.');
      return;
    }
    setEmailErr(null);
    setBusy(true);
    const r = await api(`/api/rewards/${redeeming.id}/redeem`, {
      method: 'POST',
      body: { orderRef: orderRef.trim() || undefined, note: note.trim() || undefined, portalEmail: redeeming.needsPortal ? pe : undefined },
    });
    setBusy(false);
    if (!r.ok) {
      if (r.error.fields?.portalEmail) setEmailErr(r.error.fields.portalEmail);
      return toast(r.error.message, 'error');
    }
    toast(
      redeeming.needsPortal
        ? 'Đã gửi yêu cầu. Trạng thái: “Chờ xác minh” — nhân sự InterData sẽ đối soát tài khoản Portal rồi cấp quà.'
        : 'Đã gửi yêu cầu. InterData sẽ kiểm tra điều kiện và xử lý — trạng thái hiện là “Đang xử lý”.',
      'success',
    );
    setRedeeming(null);
    setOrderRef('');
    setNote('');
    setPortalEmail('');
    router.refresh();
  };

  return (
    <div>
      <div role="tablist" aria-label="Lọc quà" className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {GROUPS.filter((g) => (g.key !== 'OTHER' && g.key !== 'REVIEW') || counts[g.key]).map((g) => (
          <button key={g.key} role="tab" aria-selected={tab === g.key} className={`btn !min-h-10 shrink-0 text-sm ${tab === g.key ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab(g.key)}>
            {g.label} <span className="opacity-70">({counts[g.key]})</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="rack p-6 text-center text-mist">Chưa có quà ở mục này. Hoàn thành minigame để tích điểm và mở các cột mốc quà!</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((r) => {
            const t = TIER_STYLE[r.tier] ?? TIER_STYLE.COMMON!;
            return (
              <li key={r.id} className="rack flex flex-col p-4" style={{ borderLeft: `4px solid ${t.color}` }}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-mist">{SOURCE_VI[r.source] ?? r.source}</p>
                    <h3 className="text-lg font-bold">{r.name}</h3>
                  </div>
                  <span className="chip shrink-0" style={{ color: t.color }}><t.icon size={12} /> {t.label}</span>
                </div>
                <p className="mt-2 text-sm text-mist">{r.conditions}</p>
                <p className="mt-2 text-xs text-fog">Nhận: {fmt(r.grantedAt)} · Hạn dùng: {fmt(r.expiresAt)}</p>
                {r.voucherCode && (
                  <div className="mt-3 rounded-lg bg-night-950 p-2">
                    <p className="text-xs text-mist">{r.codeMode === 'UNIQUE' ? 'Mã riêng của bạn — chỉ dùng một lần, không chia sẻ' : 'Mã voucher'}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <code className="flex-1 break-all font-mono text-lg text-gold-300">{r.voucherCode}</code>
                      <CopyButton text={r.voucherCode} label="Sao chép mã" className="btn btn-ghost !min-h-9 text-sm" />
                    </div>
                    {r.codeMode !== 'NONE' && <p className="mt-1 text-xs text-fog">Nhập mã này khi đặt hàng / gia hạn trên InterData.</p>}
                  </div>
                )}
                {r.codeStatus === 'PENDING' && r.status === 'AVAILABLE' && (
                  <p className="mt-3 rounded-lg bg-night-950 p-2 text-sm text-gold-300">InterData đang chuẩn bị mã voucher cho quà này — mã sẽ hiện ở đây, bạn không cần làm gì thêm.</p>
                )}
                {r.status === 'REVIEW' && (
                  <p className="mt-2 rounded-lg bg-night-950 p-2 text-sm text-gold-300">Đang xác minh — quà được giữ cho bạn và sẽ sẵn sàng sau khi InterData hoàn tất kiểm tra tài khoản.</p>
                )}
                {r.redemption && (
                  <p className="mt-2 text-sm">
                    Yêu cầu: <b>{(r.needsPortal ? PORTAL_STATE_VI : STATE_VI)[r.redemption.state] ?? r.redemption.state}</b>
                    {r.redemption.portalEmail && <span className="block text-mist">Tài khoản Portal: {r.redemption.portalEmail}</span>}
                    {r.redemption.orderRef && ` · Đơn ${r.redemption.orderRef}`}
                    {r.redemption.operatorNote && <span className="block text-mist">Ghi chú: {r.redemption.operatorNote}</span>}
                  </p>
                )}
                <div className="mt-auto pt-3">
                  {r.status === 'AVAILABLE' && r.kind !== 'ACCESS' && (r.codeMode === 'NONE' || !verified) && (
                    verified ? (
                      <button className="btn btn-go w-full sm:w-auto" onClick={() => setRedeeming(r)}>Gửi yêu cầu nhận quà</button>
                    ) : (
                      <Link href={verifyHref('/rewards')} prefetch={false} className="btn btn-go w-full sm:w-auto">{r.codeMode === 'NONE' ? 'Xác minh tài khoản để nhận quà' : 'Xác minh tài khoản để xem mã'}</Link>
                    )
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {redeeming && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-night-950/80 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="rd-title">
          <div className="rack w-full max-w-md p-5">
            <h2 id="rd-title" className="text-lg font-bold">Yêu cầu nhận: {redeeming.name}</h2>
            <p className="mt-2 text-sm text-mist">
              {redeeming.needsPortal
                ? 'Quà này được cấp trực tiếp vào tài khoản Portal InterData. Nhập email tài khoản Portal của bạn — nhân sự InterData sẽ đối soát thủ công rồi cấp quà. Yêu cầu ở trạng thái “Chờ xác minh” cho tới khi được xác minh.'
                : 'Hiện chưa kết nối tự động với hệ thống đơn hàng. Yêu cầu sẽ vào hàng đợi để nhân viên InterData kiểm tra điều kiện và xử lý trên Portal. Mỗi đơn hàng chỉ áp dụng một quyền lợi sự kiện.'}
            </p>
            {redeeming.needsPortal && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="portalEmail">Email tài khoản Portal InterData</label>
                <input
                  id="portalEmail"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={portalEmail}
                  onChange={(e) => setPortalEmail(e.target.value)}
                  maxLength={254}
                  aria-invalid={!!emailErr}
                  aria-describedby={emailErr ? 'portalEmail-err' : 'portalEmail-hint'}
                  className="mt-1 w-full rounded-lg border border-signal/20 bg-night-950 px-3 py-2.5"
                  placeholder="email-dang-ky-portal@vidu.com"
                />
                {emailErr ? (
                  <p id="portalEmail-err" className="mt-1 text-sm text-noel-400">{emailErr}</p>
                ) : (
                  <p id="portalEmail-hint" className="mt-1 text-xs text-fog">
                    Chưa có tài khoản Portal?{' '}
                    {portalRegisterUrl ? (
                      <a href={portalRegisterUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-signal underline">Đăng ký tài khoản Portal InterData</a>
                    ) : (
                      <span>Đăng ký trên Portal InterData rồi quay lại gửi yêu cầu.</span>
                    )}
                  </p>
                )}
              </>
            )}
            <label className="mt-4 block text-sm font-semibold" htmlFor="orderRef">Mã đơn hàng Portal (nếu đã có)</label>
            <input id="orderRef" value={orderRef} onChange={(e) => setOrderRef(e.target.value)} maxLength={40} className="mt-1 w-full rounded-lg border border-signal/20 bg-night-950 px-3 py-2.5" placeholder="VD: 123456" autoComplete="off" />
            <label className="mt-3 block text-sm font-semibold" htmlFor="note">Ghi chú (gói muốn dùng…)</label>
            <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={3} className="mt-1 w-full rounded-lg border border-signal/20 bg-night-950 px-3 py-2" />
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setRedeeming(null)}>Hủy</button>
              <button className="btn btn-primary" onClick={submit} disabled={busy} aria-busy={busy}>{busy ? 'Đang gửi…' : 'Gửi yêu cầu'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

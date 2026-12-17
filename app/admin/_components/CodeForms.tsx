'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client/api';

const input = 'h-10 rounded-lg border border-signal/20 bg-night-900 px-2';

/** Đặt / thay mã chung (quà giảm ≤50%) */
export function SharedCodeForm({ rewardCode, current }: { rewardCode: string; current: string | null }) {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const submit = async () => {
    if (busy) return;
    if (current && !window.confirm('Thay mã chung? Người chơi sẽ thấy mã mới ngay; mã cũ không còn hiển thị.')) return;
    setBusy(true);
    const r = await api<{ replaced: boolean }>('/api/admin/reward-codes/shared', { method: 'POST', body: { rewardCode, code, reason } });
    setBusy(false);
    if (r.ok) {
      setMsg({ ok: true, text: r.data.replaced ? 'Đã thay mã chung.' : 'Đã đặt mã chung.' });
      setCode('');
      router.refresh();
    } else setMsg({ ok: false, text: r.error.message });
  };
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-sm">
        <span className="mb-1 block text-xs text-mist">{current ? 'Mã mới' : 'Mã chung'}</span>
        <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={64} className={`${input} w-44 font-mono`} />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-xs text-mist">Lý do (bắt buộc)</span>
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className={`${input} w-56`} />
      </label>
      <button type="button" disabled={busy || code.trim().length < 3 || reason.trim().length < 3} onClick={submit} className="btn btn-primary !min-h-10">
        {busy ? 'Đang lưu…' : current ? 'Thay mã' : 'Lưu mã'}
      </button>
      {msg && (
        <p className={`w-full text-sm ${msg.ok ? 'text-pine-300' : 'text-noel-400'}`} role={msg.ok ? 'status' : 'alert'}>
          {msg.text}
        </p>
      )}
    </div>
  );
}

/** Nạp kho mã riêng (quà giảm ≥60%) — mỗi dòng một mã */
export function ImportCodesForm({ rewardCode }: { rewardCode: string }) {
  const router = useRouter();
  const [codes, setCodes] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const count = codes.split(/[\s,;]+/).filter(Boolean).length;
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    const r = await api<{ added: number; duplicates: number; backfilled: number }>('/api/admin/reward-codes/import', { method: 'POST', body: { rewardCode, codes, reason } });
    setBusy(false);
    if (r.ok) {
      const d = r.data;
      setMsg({ ok: true, text: `Đã nạp ${d.added} mã${d.duplicates ? `, bỏ qua ${d.duplicates} mã trùng` : ''}${d.backfilled ? `, đã gán bù ${d.backfilled} quà đang chờ mã` : ''}.` });
      setCodes('');
      router.refresh();
    } else setMsg({ ok: false, text: r.error.message });
  };
  return (
    <div className="space-y-2">
      <label className="block text-sm">
        <span className="mb-1 block text-xs text-mist">Dán mã, mỗi dòng một mã ({count} mã)</span>
        <textarea value={codes} onChange={(e) => setCodes(e.target.value)} rows={3} className="w-full rounded-lg border border-signal/20 bg-night-900 p-2 font-mono text-xs" />
      </label>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm">
          <span className="mb-1 block text-xs text-mist">Lý do (bắt buộc)</span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className={`${input} w-56`} />
        </label>
        <button type="button" disabled={busy || count === 0 || reason.trim().length < 3} onClick={submit} className="btn btn-primary !min-h-10">
          {busy ? 'Đang nạp…' : 'Nạp mã'}
        </button>
      </div>
      {msg && (
        <p className={`text-sm ${msg.ok ? 'text-pine-300' : 'text-noel-400'}`} role={msg.ok ? 'status' : 'alert'}>
          {msg.text}
        </p>
      )}
    </div>
  );
}

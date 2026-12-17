'use client';
import { useState } from 'react';
import { api } from '@/lib/client/api';
import { useToast } from '@/components/ui/Toast';

export function MockLogin({ returnTo, accounts }: { returnTo: string; accounts: { portalUserId: string; displayName: string; verified: boolean; createdAt: string }[] }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [verified, setVerified] = useState(true);
  const [busy, setBusy] = useState(false);
  const go = async (body: object) => {
    setBusy(true);
    const r = await api<{ redirect: string }>('/api/dev/mock-login', { method: 'POST', body: { returnTo, ...body } });
    if (!r.ok) {
      setBusy(false);
      return toast(r.error.message, 'error');
    }
    window.location.assign(r.data.redirect);
  };
  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {accounts.map((a) => (
          <li key={a.portalUserId}>
            <button disabled={busy} onClick={() => go({ portalUserId: a.portalUserId })} className="flex w-full items-center justify-between rounded-xl border border-signal/15 bg-night-800 p-3 text-left hover:border-gold-400">
              <span>
                <b>{a.displayName}</b>
                <span className="block text-xs text-mist">{a.portalUserId} · tạo {new Date(a.createdAt).toLocaleDateString('vi-VN')}</span>
              </span>
              <span className={`chip ${a.verified ? 'text-pine-300' : 'text-noel-400'}`}>{a.verified ? 'Đã xác thực' : 'Chưa xác thực'}</span>
            </button>
          </li>
        ))}
      </ul>
      <form
        className="rounded-xl border border-dashed border-signal/20 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) void go({ create: { displayName: name.trim(), verified } });
        }}
      >
        <p className="font-semibold">Tạo “tài khoản Portal mới” giả lập</p>
        <p className="text-xs text-fog">Ngày tạo = giờ giả lập hiện tại → dùng để thử referral tài khoản mới.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input aria-label="Tên hiển thị" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Tên hiển thị" className="flex-1 rounded-lg border border-signal/20 bg-night-950 px-3 py-2" />
          <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} /> Đã xác thực</label>
          <button disabled={busy || !name.trim()} className="btn btn-primary">Tạo & đăng nhập</button>
        </div>
      </form>
    </div>
  );
}

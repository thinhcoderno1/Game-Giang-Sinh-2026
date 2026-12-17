'use client';
import { useState } from 'react';
import { api } from '@/lib/client/api';

/**
 * Hỗ trợ quên mật khẩu (khi chưa có SMTP): tạo link đặt lại 1 lần, hạn 24 giờ, hiển thị MỘT lần để gửi cho khách
 * qua kênh hỗ trợ — sau khi đã xác minh người yêu cầu là chủ tài khoản.
 */
export function ResetLinkButton({ userId, email }: { userId: string; email: string }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const create = async () => {
    if (busy) return;
    if (!window.confirm(`Tạo link đặt lại mật khẩu cho ${email}? Chỉ làm khi đã xác minh người yêu cầu là chủ tài khoản. Link cũ (nếu có) sẽ mất hiệu lực.`)) return;
    setBusy(true);
    setErr(null);
    const r = await api<{ url: string; expiresAt: string }>(`/api/admin/players/${userId}/reset-link`, { method: 'POST', body: { reason } });
    setBusy(false);
    if (r.ok) setResult(r.data);
    else setErr(r.error.message);
  };

  if (result) {
    return (
      <div className="space-y-2 text-sm">
        <p className="font-bold text-pine-300">Đã tạo link — chỉ hiển thị lần này. Gửi cho khách qua kênh hỗ trợ, không đăng công khai.</p>
        <div className="flex flex-wrap items-center gap-2">
          <input readOnly value={result.url} className="h-10 min-w-0 flex-1 rounded-lg border border-signal/20 bg-night-900 px-2 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="Link đặt lại mật khẩu" />
          <button
            type="button"
            className="btn btn-primary !min-h-10"
            onClick={() => {
              void navigator.clipboard.writeText(result.url).then(() => setCopied(true));
            }}
          >
            {copied ? 'Đã sao chép' : 'Sao chép'}
          </button>
        </div>
        <p className="text-xs text-mist">Dùng 1 lần, hết hạn {new Date(result.expiresAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-sm">
        <span className="mb-1 block text-xs text-mist">Lý do / mã phiếu hỗ trợ (bắt buộc)</span>
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className="h-10 w-64 rounded-lg border border-signal/20 bg-night-900 px-2" />
      </label>
      <button type="button" disabled={busy || reason.trim().length < 3} onClick={create} className="btn btn-primary !min-h-10">
        {busy ? 'Đang tạo…' : 'Tạo link đặt lại mật khẩu'}
      </button>
      {err && <p className="w-full text-sm text-noel-400" role="alert">{err}</p>}
    </div>
  );
}

'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client/api';

export function LoginForm() {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setErr(null);
    const r = await api('/api/admin/login', {
      method: 'POST',
      body: { username: String(fd.get('username') ?? ''), password: String(fd.get('password') ?? ''), totp: String(fd.get('totp') ?? '') },
    });
    setBusy(false);
    if (r.ok) {
      router.push('/admin');
      router.refresh();
    } else setErr(r.error.message);
  }
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label className="block text-sm">
        <span className="mb-1 block text-mist">Tên đăng nhập</span>
        <input name="username" autoComplete="username" required className="h-11 w-full rounded-lg border border-signal/20 bg-night-900 px-3" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-mist">Mật khẩu</span>
        <input name="password" type="password" autoComplete="current-password" required className="h-11 w-full rounded-lg border border-signal/20 bg-night-900 px-3" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-mist">Mã xác thực 2 lớp (nếu đã bật)</span>
        <input name="totp" inputMode="numeric" pattern="\d{6}" autoComplete="one-time-code" maxLength={6} className="h-11 w-full rounded-lg border border-signal/20 bg-night-900 px-3 tracking-[0.3em]" />
      </label>
      {err && <p className="text-sm text-noel-400" role="alert">{err}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary w-full">
        {busy ? 'Đang kiểm tra…' : 'Đăng nhập'}
      </button>
    </form>
  );
}

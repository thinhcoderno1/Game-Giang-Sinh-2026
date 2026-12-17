'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client/api';

export interface Field {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'select';
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
}

/** Form thao tác admin: gửi JSON kèm CSRF, hiển thị lỗi, refresh trang khi thành công. Mọi thao tác đều có lý do để audit. */
export function ActionForm({ endpoint, fields, submitLabel, confirm, fixed, tone = 'primary' }: { endpoint: string; fields: Field[]; submitLabel: string; confirm?: string; fixed?: Record<string, string>; tone?: 'primary' | 'danger' | 'go' }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (confirm && !window.confirm(confirm)) return;
    const fd = new FormData(e.currentTarget);
    const body: Record<string, string> = { ...(fixed ?? {}) };
    for (const f of fields) {
      const v = String(fd.get(f.name) ?? '').trim();
      if (v) body[f.name] = v;
    }
    setBusy(true);
    const r = await api(endpoint, { method: 'POST', body });
    setBusy(false);
    if (r.ok) {
      setMsg({ ok: true, text: 'Đã thực hiện.' });
      router.refresh();
    } else setMsg({ ok: false, text: r.error.message });
  }
  const btn = tone === 'danger' ? 'bg-noel-500 text-snow hover:bg-noel-400' : tone === 'go' ? 'btn-go' : 'btn-primary';
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      {fields.map((f) => (
        <label key={f.name} className="text-sm">
          <span className="mb-1 block text-xs text-mist">{f.label}</span>
          {f.type === 'select' ? (
            <select name={f.name} required={f.required} className="h-10 rounded-lg border border-signal/20 bg-night-900 px-2">
              {f.options!.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ) : f.type === 'textarea' ? (
            <textarea name={f.name} required={f.required} placeholder={f.placeholder} rows={2} maxLength={500} className="w-64 rounded-lg border border-signal/20 bg-night-900 px-2 py-1" />
          ) : (
            <input name={f.name} required={f.required} placeholder={f.placeholder} maxLength={300} className="h-10 w-48 rounded-lg border border-signal/20 bg-night-900 px-2" />
          )}
        </label>
      ))}
      <button type="submit" disabled={busy} className={`btn !min-h-10 ${btn}`}>
        {busy ? 'Đang xử lý…' : submitLabel}
      </button>
      {msg && <span className={`text-xs ${msg.ok ? 'text-pine-300' : 'text-noel-400'}`}>{msg.text}</span>}
    </form>
  );
}

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn btn-ghost !min-h-9 text-sm"
      onClick={async () => {
        await api('/api/admin/logout', { method: 'POST' });
        router.push('/admin/login');
        router.refresh();
      }}
    >
      Đăng xuất
    </button>
  );
}

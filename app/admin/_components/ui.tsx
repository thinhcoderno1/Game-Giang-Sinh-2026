import Link from 'next/link';

const fmt = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return '—';
  return fmt.format(typeof d === 'string' ? new Date(d) : d);
}

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-2xl font-extrabold">{title}</h1>
      {sub && <p className="mt-1 text-sm text-mist">{sub}</p>}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-signal/15 bg-night-800 px-4 py-3">
      <div className="text-xs uppercase tracking-wider text-mist">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-fog">{hint}</div>}
    </div>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-signal/15">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-night-700/70 text-xs uppercase tracking-wider text-mist">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-3 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-signal/10">
          {empty ? (
            <tr>
              <td colSpan={head.length} className="px-3 py-6 text-center text-mist">
                Không có dữ liệu.
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ page, pageSize, total, base, params }: { page: number; pageSize: number; total: number; base: string; params?: Record<string, string | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params ?? {})) if (v) q.set(k, v);
    q.set('page', String(p));
    return `${base}?${q.toString()}`;
  };
  return (
    <div className="mt-3 flex items-center justify-between text-sm text-mist">
      <span>
        Tổng {total} • Trang {page}/{pages}
      </span>
      <div className="flex gap-2">
        {page > 1 && (
          <Link className="btn btn-ghost !min-h-9" href={href(page - 1)}>
            ← Trước
          </Link>
        )}
        {page < pages && (
          <Link className="btn btn-ghost !min-h-9" href={href(page + 1)}>
            Sau →
          </Link>
        )}
      </div>
    </div>
  );
}

export function FilterBar({ base, name, options, current, extra }: { base: string; name: string; options: string[]; current?: string; extra?: React.ReactNode }) {
  return (
    <form action={base} className="mb-4 flex flex-wrap items-end gap-2">
      {extra}
      <label className="text-sm">
        <span className="mb-1 block text-xs text-mist">Trạng thái</span>
        <select name={name} defaultValue={current ?? ''} className="h-10 rounded-lg border border-signal/20 bg-night-800 px-2">
          <option value="">Tất cả</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </label>
      <button className="btn btn-secondary !min-h-10" type="submit">
        Lọc
      </button>
    </form>
  );
}

export function StateChip({ s }: { s: string }) {
  const tone =
    /QUALIFIED|REDEEMED|ACTIVE|CLEARED|FINAL_CLAIMED|COMPLETED/.test(s)
      ? 'text-pine-300'
      : /REJECTED|BLOCKED|CONFIRMED|EXPIRED|PAUSED/.test(s)
        ? 'text-noel-400'
        : /REVIEW|PENDING|OPEN|PROCESSING|REDEEMING/.test(s)
          ? 'text-gold-300'
          : 'text-mist';
  return <span className={`chip ${tone}`}>{s}</span>;
}

export const pageNum = (v: string | string[] | undefined) => Math.max(1, Number(Array.isArray(v) ? v[0] : v) || 1);
export const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

/** Tóm tắt JSON chi tiết tín hiệu/hồ sơ thành chuỗi ngắn "khóa: giá trị" (React tự escape khi render) */
export function fmtDetails(details: unknown): string {
  if (details === null || details === undefined) return '—';
  if (typeof details !== 'object') return String(details).slice(0, 200);
  const entries = Array.isArray(details) ? details.map((v, i) => [String(i), v] as const) : Object.entries(details as Record<string, unknown>);
  if (entries.length === 0) return '—';
  return entries
    .map(([k, v]) => `${k}: ${typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v)}`)
    .join(' • ')
    .slice(0, 300);
}

export interface SignalRow {
  id: string;
  kind: string;
  label: string;
  weight: number;
  details: unknown;
  createdAt: Date | string;
}

/** Bảng tín hiệu rủi ro (nhãn tiếng Việt). Chỉ hiển thị cho quản trị — không công khai cho người chơi. */
export function SignalTable({ signals, compact }: { signals: SignalRow[]; compact?: boolean }) {
  if (signals.length === 0) return <p className="text-xs text-mist">Chưa ghi nhận tín hiệu rủi ro.</p>;
  return (
    <div className="overflow-x-auto rounded-lg border border-signal/10">
      <table className={`w-full text-left ${compact ? 'text-xs' : 'text-sm'}`}>
        <thead className="bg-night-700/50 text-[11px] uppercase tracking-wider text-mist">
          <tr>
            <th className="px-2 py-1 font-semibold">Tín hiệu</th>
            <th className="px-2 py-1 font-semibold">Trọng số</th>
            <th className="px-2 py-1 font-semibold">Chi tiết</th>
            <th className="px-2 py-1 font-semibold">Thời điểm</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-signal/10">
          {signals.map((s) => (
            <tr key={s.id} className="align-top">
              <td className="px-2 py-1">
                {s.label}
                <span className="block font-mono text-[10px] text-fog">{s.kind}</span>
              </td>
              <td className="px-2 py-1 tabular-nums">{s.weight}</td>
              <td className="max-w-[260px] break-words px-2 py-1 text-mist">{fmtDetails(s.details)}</td>
              <td className="whitespace-nowrap px-2 py-1">{fmtDate(s.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

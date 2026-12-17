import { getAdmin } from '@/lib/admin/auth';
import { listAudit } from '@/lib/admin/services';
import { AppError } from '@/lib/server/errors';
import { PageTitle, Pager, Table, fmtDate, pageNum, str } from '../../_components/ui';

export default async function Audit({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const action = str(sp.action);
  let d: Awaited<ReturnType<typeof listAudit>>;
  try {
    d = await listAudit(await getAdmin(), { action, page: pageNum(sp.page) });
  } catch (e) {
    if (e instanceof AppError && e.code === 'FORBIDDEN') return <p className="text-mist">Vai trò của bạn không có quyền xem audit log.</p>;
    throw e;
  }
  return (
    <div>
      <PageTitle title="Audit log" sub="Nhật ký chỉ ghi thêm (append-only, DB chặn sửa/xóa)." />
      <form action="/admin/audit" className="mb-4 flex items-end gap-2">
        <label className="text-sm">
          <span className="mb-1 block text-xs text-mist">Lọc theo hành động (tiền tố)</span>
          <input name="action" defaultValue={action} placeholder="VD: REDEMPTION, CAMPAIGN" className="h-10 w-64 rounded-lg border border-signal/20 bg-night-800 px-2" />
        </label>
        <button className="btn btn-secondary !min-h-10">Lọc</button>
      </form>
      <Table head={['#', 'Thời gian', 'Tác nhân', 'Hành động', 'Đối tượng', 'Lý do', 'Chi tiết']} empty={d.rows.length === 0}>
        {d.rows.map((r) => (
          <tr key={r.id} className="align-top">
            <td className="px-3 py-2 text-xs text-mist">{r.id}</td>
            <td className="px-3 py-2 text-xs">{fmtDate(r.createdAt)}</td>
            <td className="px-3 py-2 text-xs">
              {r.actorType}
              {r.actor ? `: ${String(r.actor).slice(0, 18)}` : ''}
            </td>
            <td className="px-3 py-2 font-mono text-xs">{r.action}</td>
            <td className="px-3 py-2 text-xs">{r.entityType ? `${r.entityType}:${String(r.entityId ?? '').slice(0, 12)}` : '—'}</td>
            <td className="px-3 py-2 text-xs">{r.reason ?? '—'}</td>
            <td className="max-w-[320px] px-3 py-2 font-mono text-[11px] break-all text-mist">{r.after ? JSON.stringify(r.after).slice(0, 240) : ''}</td>
          </tr>
        ))}
      </Table>
      <Pager page={d.page} pageSize={d.pageSize} total={d.total} base="/admin/audit" params={{ action }} />
    </div>
  );
}

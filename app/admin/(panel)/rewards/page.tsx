import Link from 'next/link';
import { getAdmin } from '@/lib/admin/auth';
import { getOverview, listRewardGrants } from '@/lib/admin/services';
import { FilterBar, PageTitle, Pager, StateChip, Table, fmtDate, pageNum, str } from '../../_components/ui';

export default async function Rewards({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const status = str(sp.status);
  const source = str(sp.source);
  const admin = await getAdmin();
  const [d, o] = await Promise.all([listRewardGrants(admin, { status, source, page: pageNum(sp.page) }), getOverview(admin)]);
  return (
    <div className="space-y-6">
      <PageTitle title="Quà & tồn kho" sub="Chỉ đọc. Không có chức năng sửa tồn kho, xác suất hay chọn người trúng." />
      <Table head={['Mã', 'Phần thưởng', 'Ban đầu', 'Còn lại']}>
        {o.inventory.map((i) => (
          <tr key={i.code}>
            <td className="px-3 py-2 font-mono text-xs">{i.code}</td>
            <td className="px-3 py-2">{i.name}</td>
            <td className="px-3 py-2 tabular-nums">{i.initial}</td>
            <td className="px-3 py-2 tabular-nums">{i.remaining}</td>
          </tr>
        ))}
      </Table>
      <div>
        <FilterBar
          base="/admin/rewards"
          name="status"
          options={['AVAILABLE', 'REDEEMING', 'REDEEMED', 'EXPIRED', 'REVIEW', 'CANCELLED']}
          current={status}
          extra={
            <label className="text-sm">
              <span className="mb-1 block text-xs text-mist">Nguồn</span>
              <select name="source" defaultValue={source ?? ''} className="h-10 rounded-lg border border-signal/20 bg-night-800 px-2">
                <option value="">Tất cả</option>
                <option value="MILESTONE">MILESTONE</option>
                <option value="FINAL">FINAL</option>
              </select>
            </label>
          }
        />
        <Table head={['Người chơi', 'Nguồn', 'Phần thưởng', 'Tier', 'Trạng thái', 'Cấp lúc', 'Hết hạn']} empty={d.rows.length === 0}>
          {d.rows.map((g) => (
            <tr key={g.id}>
              <td className="px-3 py-2 font-mono text-xs">
                <Link className="underline decoration-dotted" href={`/admin/players/${g.userId}`}>
                  {g.account}
                </Link>
              </td>
              <td className="px-3 py-2 text-xs">{g.source}</td>
              <td className="px-3 py-2">{g.name}</td>
              <td className="px-3 py-2">{g.tier}</td>
              <td className="px-3 py-2">
                <StateChip s={g.status} />
              </td>
              <td className="px-3 py-2 text-xs">{fmtDate(g.grantedAt)}</td>
              <td className="px-3 py-2 text-xs">{fmtDate(g.expiresAt)}</td>
            </tr>
          ))}
        </Table>
        <Pager page={d.page} pageSize={d.pageSize} total={d.total} base="/admin/rewards" params={{ status, source }} />
      </div>
    </div>
  );
}

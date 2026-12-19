import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAdmin } from '@/lib/admin/auth';
import { listFinalPrizeOdds, listRewardGrants } from '@/lib/admin/services';
import { FilterBar, PageTitle, Pager, StateChip, Table, fmtDate, pageNum, str } from '../../_components/ui';

const pct = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 2 });

export default async function Rewards({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const status = str(sp.status);
  const source = str(sp.source);
  const admin = await getAdmin();
  if (!admin) redirect('/admin/login');
  const [d, prizes] = await Promise.all([listRewardGrants(admin, { status, source, page: pageNum(sp.page) }), listFinalPrizeOdds(admin)]);
  return (
    <div className="space-y-6">
      <PageTitle title="Quà & tồn kho" sub="Tỷ lệ hiện tại dựa trên tồn kho và áp dụng cho tài khoản chưa nhận quà dịch vụ miễn phí." />
      <Table head={['Mã', 'Phần thưởng', 'Số suất ban đầu', 'Số suất còn lại', 'Tỷ lệ ban đầu', 'Tỷ lệ hiện tại']} empty={prizes.length === 0}>
        {prizes.map((i) => (
          <tr key={i.code}>
            <td className="px-3 py-2 font-mono text-xs">{i.code}</td>
            <td className="px-3 py-2">{i.name}</td>
            <td className="px-3 py-2 tabular-nums">{i.initial ?? 'Không giới hạn'}</td>
            <td className="px-3 py-2 tabular-nums">{i.remaining ?? 'Không giới hạn'}</td>
            <td className="px-3 py-2 tabular-nums">{pct.format(i.baseProbability)}</td>
            <td className="px-3 py-2 tabular-nums">{pct.format(i.currentProbability)}</td>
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

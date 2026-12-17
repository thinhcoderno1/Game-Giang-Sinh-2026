import Link from 'next/link';
import { getAdmin } from '@/lib/admin/auth';
import { listPlayers } from '@/lib/admin/services';
import { FilterBar, PageTitle, Pager, StateChip, Table, fmtDate, pageNum, str } from '../../_components/ui';

export default async function Players({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = str(sp.q);
  const status = str(sp.status);
  const data = await listPlayers(await getAdmin(), { q, status, page: pageNum(sp.page) });
  return (
    <div>
      <PageTitle title="Người chơi" sub="Tìm theo email tài khoản Game hoặc tên hiển thị." />
      <FilterBar
        base="/admin/players"
        name="status"
        options={['ACTIVE', 'REVIEW', 'BLOCKED']}
        current={status}
        extra={
          <label className="text-sm">
            <span className="mb-1 block text-xs text-mist">Tìm kiếm</span>
            <input name="q" defaultValue={q} maxLength={80} className="h-10 w-56 rounded-lg border border-signal/20 bg-night-800 px-2" />
          </label>
        }
      />
      <Table head={['Email tài khoản', 'Tên', 'Đã xác minh', 'Trạng thái', 'Tham gia', 'Điểm rủi ro', 'Minigame xong', 'Lượt', 'Quà', 'Ref. hợp lệ']} empty={data.rows.length === 0}>
        {data.rows.map((r) => (
          <tr key={r.userId}>
            <td className="px-3 py-2 font-mono text-xs">
              <Link className="underline decoration-dotted hover:text-gold-300" href={`/admin/players/${r.userId}`}>
                {r.account}
              </Link>
            </td>
            <td className="px-3 py-2">{r.displayName ?? '—'}</td>
            <td className="px-3 py-2">{r.verified ? 'Có' : 'Chưa'}</td>
            <td className="px-3 py-2">
              <StateChip s={r.status} />
            </td>
            <td className="px-3 py-2 text-xs">{fmtDate(r.joinedAt)}</td>
            <td className="px-3 py-2 tabular-nums">{r.riskScore}</td>
            <td className="px-3 py-2 tabular-nums">{r.challengesCompleted}</td>
            <td className="px-3 py-2 tabular-nums">{r.runs}</td>
            <td className="px-3 py-2 tabular-nums">{r.rewards}</td>
            <td className="px-3 py-2 tabular-nums">{r.referralsQualified}</td>
          </tr>
        ))}
      </Table>
      <Pager page={data.page} pageSize={data.pageSize} total={data.total} base="/admin/players" params={{ q, status }} />
    </div>
  );
}

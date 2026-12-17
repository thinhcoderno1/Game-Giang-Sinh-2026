import Link from 'next/link';
import { getAdmin } from '@/lib/admin/auth';
import { listRuns } from '@/lib/admin/services';
import { POINTS } from '@/lib/campaign/definition';
import { FilterBar, PageTitle, Pager, StateChip, Table, fmtDate, pageNum, str } from '../../_components/ui';

export default async function Runs({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const status = str(sp.status);
  const d = await listRuns(await getAdmin(), { status, page: pageNum(sp.page) });
  return (
    <div>
      <PageTitle title="Lượt chơi" sub="Chỉ xem. Admin không có chức năng cấp điểm, cấp lượt hay bỏ qua luật." />
      <FilterBar base="/admin/runs" name="status" options={['ACTIVE', 'ALL_LEVELS_COMPLETED', 'FINAL_ELIGIBLE', 'FINAL_CLAIMED', 'EXPIRED']} current={status} />
      <Table head={['Người chơi', 'Lượt #', 'Nguồn', 'Trạng thái', 'Minigame xong', 'Màn xong', 'Điểm', 'Bắt đầu', 'Nhận quà cuối']} empty={d.rows.length === 0}>
        {d.rows.map((r) => (
          <tr key={r.id}>
            <td className="px-3 py-2 font-mono text-xs">
              <Link className="underline decoration-dotted" href={`/admin/players/${r.userId}`}>
                {r.account}
              </Link>
            </td>
            <td className="px-3 py-2">{r.runNumber}</td>
            <td className="px-3 py-2 text-xs">
              {r.source}
              {r.batch ? ` #${r.batch}` : ''}
            </td>
            <td className="px-3 py-2">
              <StateChip s={r.status} />
            </td>
            <td className="px-3 py-2 tabular-nums">
              {r.challengesCompleted}/{POINTS.totalChallenges}
            </td>
            <td className="px-3 py-2 tabular-nums">
              {r.levelsCompleted}/{POINTS.levelsRequiredForFinal}
            </td>
            <td className="px-3 py-2 tabular-nums">{r.score}</td>
            <td className="px-3 py-2 text-xs">{fmtDate(r.startedAt)}</td>
            <td className="px-3 py-2 text-xs">{fmtDate(r.finalClaimedAt)}</td>
          </tr>
        ))}
      </Table>
      <Pager page={d.page} pageSize={d.pageSize} total={d.total} base="/admin/runs" params={{ status }} />
    </div>
  );
}

import Link from 'next/link';
import { getAdmin } from '@/lib/admin/auth';
import { listReferrals } from '@/lib/admin/services';
import { REFERRAL } from '@/lib/campaign/definition';
import { ActionForm } from '../../_components/ActionForm';
import { FilterBar, PageTitle, Pager, StateChip, Table, fmtDate, pageNum, str } from '../../_components/ui';

export default async function Referrals({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const status = str(sp.status) ?? 'REVIEW';
  const admin = await getAdmin();
  const d = await listReferrals(admin, { status, page: pageNum(sp.page) });
  const canOperate = admin?.role === 'OWNER' || admin?.role === 'OPERATOR';
  return (
    <div>
      <PageTitle
        title="Referral"
        sub={`Chung IP không phải căn cứ duy nhất để từ chối. Duyệt → QUALIFIED và cấp một lượt khi đủ ${REFERRAL.perExtraRun} lượt mời hợp lệ. Từ chối không thu hồi lượt đã cấp.`}
      />
      <FilterBar base="/admin/referrals" name="status" options={['REVIEW', 'PENDING', 'VERIFIED', 'QUALIFIED', 'REJECTED']} current={status} />
      <Table head={['Người mời', 'Người được mời', 'Trạng thái', 'Lý do rà soát', 'Ghi nhận', 'Hợp lệ lúc', 'Xử lý']} empty={d.rows.length === 0}>
        {d.rows.map((r) => (
          <tr key={r.id} className="align-top">
            <td className="px-3 py-2 font-mono text-xs">
              <Link className="underline decoration-dotted" href={`/admin/players/${r.inviterId}`}>
                {r.inviter}
              </Link>
            </td>
            <td className="px-3 py-2 font-mono text-xs">
              <Link className="underline decoration-dotted" href={`/admin/players/${r.inviteeId}`}>
                {r.invitee}
              </Link>
            </td>
            <td className="px-3 py-2">
              <StateChip s={r.status} />
            </td>
            <td className="px-3 py-2 text-xs">{r.reviewReason ?? '—'}</td>
            <td className="px-3 py-2 text-xs">{fmtDate(r.createdAt)}</td>
            <td className="px-3 py-2 text-xs">{fmtDate(r.qualifiedAt)}</td>
            <td className="px-3 py-2">
              {canOperate && r.status === 'REVIEW' ? (
                <ActionForm
                  endpoint={`/api/admin/referrals/${r.id}/review`}
                  submitLabel="Xác nhận"
                  fields={[
                    {
                      name: 'decision',
                      label: 'Quyết định',
                      type: 'select',
                      options: [
                        { value: 'APPROVE', label: 'Duyệt hợp lệ' },
                        { value: 'REJECT', label: 'Từ chối' },
                      ],
                    },
                    { name: 'reason', label: 'Lý do', required: true },
                  ]}
                />
              ) : (
                <span className="text-xs text-mist">—</span>
              )}
            </td>
          </tr>
        ))}
      </Table>
      <Pager page={d.page} pageSize={d.pageSize} total={d.total} base="/admin/referrals" params={{ status }} />
    </div>
  );
}

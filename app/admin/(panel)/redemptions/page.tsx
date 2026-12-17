import Link from 'next/link';
import { getAdmin } from '@/lib/admin/auth';
import { listRedemptions } from '@/lib/admin/services';
import { ActionForm } from '../../_components/ActionForm';
import { FilterBar, PageTitle, Pager, StateChip, Table, fmtDate, pageNum, str } from '../../_components/ui';

export default async function Redemptions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const state = str(sp.state) ?? 'PENDING';
  const admin = await getAdmin();
  const d = await listRedemptions(admin, { state, page: pageNum(sp.page) });
  const canOperate = admin?.role === 'OWNER' || admin?.role === 'OPERATOR';
  return (
    <div>
      <PageTitle
        title="Hàng đợi đổi quà"
        sub="Chưa có billing API: operator kiểm tra điều kiện, xử lý trên Portal, rồi ghi mã đơn/ticket. Quà CẤP VÀO PORTAL (dịch vụ FREE, SSD, ngày sử dụng): đối soát email Portal người chơi khai báo → “Đã xác minh” → cấp → “Đã cấp thưởng”. Game không kết nối Portal: việc xác minh là thủ công. Chỉ đánh dấu ĐÃ CẤP khi đã thực sự xử lý. Mỗi đơn hàng chỉ một quyền lợi."
      />
      <FilterBar base="/admin/redemptions" name="state" options={['PENDING', 'VERIFIED', 'PROCESSING', 'REDEEMED', 'REJECTED']} current={state} />
      <Table head={['Người chơi', 'Phần thưởng', 'Email Portal', 'Mã đơn KH', 'Ghi chú KH', 'Trạng thái', 'Gửi lúc', 'Hết hạn quà', 'Xử lý']} empty={d.rows.length === 0}>
        {d.rows.map((r) => (
          <tr key={r.id} className="align-top">
            <td className="px-3 py-2 font-mono text-xs">
              <Link className="underline decoration-dotted" href={`/admin/players/${r.userId}`}>
                {r.account}
              </Link>
            </td>
            <td className="px-3 py-2">
              {r.reward}
              <div className="text-xs text-mist">{r.tier}</div>
              {r.needsPortal && <div className="mt-1 text-xs text-gold-300">Cấp vào Portal — cần xác minh</div>}
            </td>
            <td className="px-3 py-2 font-mono text-xs break-all">
              {r.portalEmail ?? '—'}
              {r.verifiedAt && <div className="text-pine-300">Đã xác minh {fmtDate(r.verifiedAt)}</div>}
            </td>
            <td className="px-3 py-2 font-mono text-xs">{r.orderRef ?? '—'}</td>
            <td className="max-w-[200px] px-3 py-2 text-xs break-words">{r.userNote ?? '—'}</td>
            <td className="px-3 py-2">
              <StateChip s={r.state} />
              {r.externalRef && <div className="mt-1 text-xs text-mist">Ref: {r.externalRef}</div>}
              {r.operatorNote && <div className="text-xs text-mist">{r.operatorNote}</div>}
            </td>
            <td className="px-3 py-2 text-xs">{fmtDate(r.createdAt)}</td>
            <td className="px-3 py-2 text-xs">{fmtDate(r.expiresAt)}</td>
            <td className="px-3 py-2">
              {canOperate && (r.state === 'PENDING' || r.state === 'VERIFIED' || r.state === 'PROCESSING') ? (
                <ActionForm
                  endpoint={`/api/admin/redemptions/${r.id}/resolve`}
                  submitLabel="Cập nhật"
                  fields={[
                    {
                      name: 'state',
                      label: 'Chuyển sang',
                      type: 'select',
                      options:
                        r.needsPortal && r.state === 'PENDING'
                          ? [
                              { value: 'VERIFIED', label: 'Đã xác minh TK Portal' },
                              { value: 'REJECTED', label: 'Từ chối (trả quà về KH)' },
                            ]
                          : [
                              ...(r.state !== 'PROCESSING' ? [{ value: 'PROCESSING', label: 'Đang xử lý' }] : []),
                              { value: 'REDEEMED', label: r.needsPortal ? 'Đã cấp thưởng' : 'Đã đổi xong' },
                              { value: 'REJECTED', label: 'Từ chối (trả quà về KH)' },
                            ],
                    },
                    { name: 'reason', label: 'Lý do / ghi chú', required: true },
                    { name: 'externalRef', label: 'Mã đơn/ticket Portal', placeholder: 'Bắt buộc khi ĐÃ ĐỔI / ĐÃ CẤP' },
                    { name: 'voucherCode', label: 'Mã voucher cấp cho KH', placeholder: 'Nếu có' },
                  ]}
                />
              ) : (
                <span className="text-xs text-mist">—</span>
              )}
            </td>
          </tr>
        ))}
      </Table>
      <Pager page={d.page} pageSize={d.pageSize} total={d.total} base="/admin/redemptions" params={{ state }} />
    </div>
  );
}

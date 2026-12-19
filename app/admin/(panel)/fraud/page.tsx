import Link from 'next/link';
import { getAdmin } from '@/lib/admin/auth';
import { listFraud } from '@/lib/admin/services';
import { REFERRAL } from '@/lib/campaign/definition';
import { ActionForm } from '../../_components/ActionForm';
import { FilterBar, PageTitle, Pager, SignalTable, StateChip, fmtDate, fmtDetails, pageNum, str } from '../../_components/ui';

/** Giải thích mã lý do hồ sơ bằng tiếng Việt */
function reasonLabel(code: string): string {
  if (code === 'RISK_MULTI_SIGNAL') return 'Nhiều tín hiệu rủi ro (≥ 2 nhóm mạnh)';
  const ref: Record<string, string> = {
    REFERRAL_INVITER_UNDER_REVIEW: 'Referral: người mời đang bị rà soát',
    REFERRAL_INVITEE_UNDER_REVIEW: 'Referral: người được mời đang bị rà soát',
    REFERRAL_SAME_DEVICE_AS_INVITER: 'Referral: người được mời dùng chung thiết bị với người mời',
    REFERRAL_INVITEE_DEVICE_CLUSTER: 'Referral: cụm tài khoản được mời dùng chung thiết bị',
    REFERRAL_INVITER_VELOCITY: 'Referral: tốc độ mời bất thường',
    REFERRAL_ACCOUNT_BURST: 'Referral: tài khoản được mời tạo dồn dập',
  };
  return ref[code] ?? code;
}

export default async function Fraud({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const state = str(sp.state) ?? 'OPEN';
  const admin = await getAdmin();
  const d = await listFraud(admin, { state, page: pageNum(sp.page) });
  const canOperate = admin?.role === 'OWNER' || admin?.role === 'OPERATOR';
  return (
    <div>
      <PageTitle
        title="Hành vi đáng ngờ"
        sub="Tín hiệu rủi ro chỉ để rà soát, không tự kết luận gian lận và không ảnh hưởng tỷ lệ trúng thưởng. Không công khai chi tiết tín hiệu cho người chơi. Khóa tài khoản thực hiện ở trang người chơi."
      />
      <div className="mb-4 rounded-lg border border-signal/15 bg-night-800 p-3 text-xs text-mist">
        <p>
          <b className="text-snow">Không vi phạm</b>: mở lại tài khoản (nếu đang REVIEW và không còn hồ sơ mở khác), trả quà tạm giữ về “Chưa đổi”, tính các referral liên quan là hợp
          lệ và cấp một lượt bổ sung khi người mời đủ {REFERRAL.perExtraRun} lượt mời hợp lệ.
        </p>
        <p className="mt-1">
          <b className="text-snow">Xác nhận vi phạm</b>: từ chối các referral liên quan đang rà soát và hủy quà đang tạm giữ. Trạng thái tài khoản giữ nguyên — muốn khóa hãy thao tác ở
          trang người chơi.
        </p>
      </div>
      <FilterBar base="/admin/fraud" name="state" options={['OPEN', 'CLEARED', 'CONFIRMED']} current={state} />
      {d.rows.length === 0 ? (
        <p className="rounded-xl border border-signal/15 px-3 py-6 text-center text-sm text-mist">Không có dữ liệu.</p>
      ) : (
        <div className="space-y-4">
          {d.rows.map((f) => (
            <article key={f.id} className="rack space-y-3 p-4">
              <header className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <Link className="font-mono text-xs underline decoration-dotted" href={`/admin/players/${f.userId}`}>
                  {f.account}
                </Link>
                <span>
                  Hồ sơ: <StateChip s={f.state} />
                </span>
                <span>
                  Tài khoản: {f.participantStatus ? <StateChip s={f.participantStatus} /> : <span className="text-mist">—</span>}
                </span>
                <span>
                  Điểm rủi ro: <b className="tabular-nums">{f.riskScore}</b>
                </span>
                <span className="text-xs text-mist">Tạo lúc {fmtDate(f.createdAt)}</span>
              </header>
              <div className="text-sm">
                <span className="font-semibold">{reasonLabel(f.reasonCode)}</span>
                <span className="ml-2 font-mono text-[11px] text-fog">{f.reasonCode}</span>
                <p className="mt-0.5 text-xs text-mist">Chi tiết: {fmtDetails(f.details)}</p>
              </div>
              <div>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-mist">Tín hiệu rủi ro gần đây</h3>
                <SignalTable signals={f.signals} compact />
              </div>
              {f.state !== 'OPEN' ? (
                <p className="text-xs text-mist">
                  Kết luận lúc {fmtDate(f.resolvedAt)} — ghi chú: {f.resolutionNote ?? '—'}
                </p>
              ) : canOperate ? (
                <ActionForm
                  endpoint={`/api/admin/fraud/${f.id}/resolve`}
                  submitLabel="Kết luận"
                  confirm="Xác nhận kết luận hồ sơ này? Thao tác sẽ cập nhật referral và quà đang tạm giữ của tài khoản."
                  fields={[
                    {
                      name: 'state',
                      label: 'Kết luận',
                      type: 'select',
                      options: [
                        { value: 'CLEARED', label: 'Không vi phạm' },
                        { value: 'CONFIRMED', label: 'Xác nhận vi phạm' },
                      ],
                    },
                    { name: 'reason', label: 'Ghi chú (bắt buộc)', required: true },
                  ]}
                />
              ) : (
                <p className="text-xs text-mist">Chỉ Operator/Owner được kết luận hồ sơ.</p>
              )}
            </article>
          ))}
        </div>
      )}
      <Pager page={d.page} pageSize={d.pageSize} total={d.total} base="/admin/fraud" params={{ state }} />
    </div>
  );
}

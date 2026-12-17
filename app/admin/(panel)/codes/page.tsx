import { getAdmin } from '@/lib/admin/auth';
import { listCodeRewards } from '@/lib/admin/reward-codes';
import { CAN_OPERATE } from '@/lib/admin/rbac';
import { ImportCodesForm, SharedCodeForm } from '../../_components/CodeForms';
import { PageTitle } from '../../_components/ui';

/** Quản lý mã voucher: mã chung (giảm ≤50%) và kho mã riêng (giảm ≥60%, mỗi lượt trúng 1 mã) */
export default async function Codes() {
  const admin = await getAdmin();
  const rows = await listCodeRewards(admin);
  const canEdit = !!admin && CAN_OPERATE.includes(admin.role);
  const shared = rows.filter((r) => r.mode === 'SHARED');
  const unique = rows.filter((r) => r.mode === 'UNIQUE');
  const missing = shared.filter((r) => !r.sharedCode).length + unique.filter((r) => r.pool && r.pool.waiting > 0).length;
  return (
    <div className="space-y-6">
      <PageTitle
        title="Mã voucher"
        sub="Người chơi chỉ thấy mã sau khi xác minh tài khoản. Giá trị mã không ghi vào audit log. Không có thao tác xóa mã đã gán."
      />
      {missing > 0 && (
        <p className="rounded-lg border border-noel-400/40 bg-noel-600/15 p-3 text-sm" role="status">
          Còn {missing} quà chưa có mã hoặc có người đang chờ mã — người chơi sẽ thấy “InterData đang chuẩn bị mã”.
        </p>
      )}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Mã chung — quà giảm từ 50% trở xuống</h2>
        <p className="text-sm text-mist">Mọi người nhận cùng quà dùng chung một mã.</p>
        {shared.map((r) => (
          <div key={r.rewardCode} className="rack space-y-2 p-4">
            <p className="font-semibold">
              {r.name} <span className="font-mono text-xs text-fog">{r.rewardCode} · {r.source === 'MILESTONE' ? 'Quà mốc' : 'Kho quà cuối'}</span>
            </p>
            <p className="text-sm">
              Mã hiện tại: {r.sharedCode ? <b className="font-mono text-gold-300">{r.sharedCode}</b> : <span className="text-noel-400">chưa có</span>}
            </p>
            {canEdit && <SharedCodeForm rewardCode={r.rewardCode} current={r.sharedCode} />}
          </div>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Mã riêng — quà giảm từ 60% trở lên</h2>
        <p className="text-sm text-mist">Mỗi lượt trúng nhận một mã riêng từ kho, dùng một lần. Nạp đủ mã trước khi mở chương trình; nếu hết, quà vẫn được trao và mã sẽ tự gán khi nạp thêm.</p>
        {unique.map((r) => (
          <div key={r.rewardCode} className="rack space-y-2 p-4">
            <p className="font-semibold">
              {r.name} <span className="font-mono text-xs text-fog">{r.rewardCode}</span>
            </p>
            {r.pool && (
              <p className="text-sm tabular-nums">
                Đã nạp <b>{r.pool.total}</b> · đã gán <b>{r.pool.assigned}</b> · còn trống <b>{r.pool.free}</b>
                {r.pool.waiting > 0 && <span className="text-noel-400"> · {r.pool.waiting} quà đang chờ mã</span>}
              </p>
            )}
            {canEdit && <ImportCodesForm rewardCode={r.rewardCode} />}
          </div>
        ))}
      </section>
    </div>
  );
}

import { redirect } from 'next/navigation';
import { getAdmin } from '@/lib/admin/auth';
import { getCampaign } from '@/lib/campaign/service';
import { CONFIG_VERSION, MILESTONES, POINTS } from '@/lib/campaign/definition';
import { FINAL_REWARDS } from '@/lib/campaign/final-rewards';
import { formatExpiryVi } from '@/lib/campaign/time';
import { ActionForm, type Field } from '../../_components/ActionForm';
import { PageTitle, StateChip, Table, fmtDate } from '../../_components/ui';

export default async function CampaignPage() {
  const admin = await getAdmin();
  if (!admin) redirect('/admin/login');
  const c = await getCampaign();
  const owner = admin.role === 'OWNER';
  const reason: Field = { name: 'reason', label: 'Lý do (bắt buộc)', type: 'textarea', required: true };
  return (
    <div className="space-y-6">
      <PageTitle title="Cấu hình & trạng thái chiến dịch" />
      <div className="rack grid gap-2 p-4 text-sm md:grid-cols-2">
        <p>
          Trạng thái: <StateChip s={c.state} />
        </p>
        <p>
          Phiên bản cấu hình: <b>{c.configVersion}</b> {c.configVersion !== CONFIG_VERSION && <span className="text-noel-400">(mã nguồn: {CONFIG_VERSION})</span>}
        </p>
        <p>Bắt đầu: {fmtDate(c.startAt)}</p>
        <p>Kết thúc: {fmtDate(c.endAt)}</p>
        <p>Hạn dùng quà {formatExpiryVi(c.redeemUntil)} (giờ Việt Nam)</p>
        <p>
          Phê duyệt cấu hình:{' '}
          {c.configApprovedAt ? `${fmtDate(c.configApprovedAt)} bởi ${c.configApprovedBy ?? '—'}` : <span className="text-noel-400">Chưa phê duyệt</span>}
        </p>
        {c.state === 'PAUSED' && (
          <p className="md:col-span-2">
            Đang tạm dừng: {c.pausedReason} — Thông báo công khai: “{c.publicNotice}”
          </p>
        )}
      </div>

      <div className="rack p-4 text-sm leading-relaxed text-mist">
        <h2 className="mb-2 text-base font-bold text-snow">Quy tắc thay đổi cấu hình</h2>
        <p>
          Xác suất, số suất, mốc điểm và điều kiện quà được đóng băng theo phiên bản cấu hình trong mã nguồn ({CONFIG_VERSION}). Trang quản trị KHÔNG có chức năng sửa xác suất, tồn kho, điểm, chọn
          người trúng hay ép cấp quà. Mọi yêu cầu sửa cấu hình khi chiến dịch đã phê duyệt/đang chạy đều bị từ chối (CONFIG_LOCKED). Thay đổi thể lệ phải được InterData phê duyệt, công bố đầy đủ và
          triển khai bằng phiên bản cấu hình mới.
        </p>
        <p className="mt-2">Tạm dừng chỉ chặn thao tác mới và hiển thị thông báo công khai; không xóa kết quả đã phát, không đổi tỷ lệ.</p>
      </div>

      {owner ? (
        <div className="rack space-y-4 p-4">
          <h2 className="font-bold">Thao tác (Owner)</h2>
          {c.state === 'DRAFT' && (
            <ActionForm
              endpoint="/api/admin/campaign/approve"
              submitLabel="Phê duyệt cấu hình"
              confirm="Xác nhận InterData đã phê duyệt thể lệ, xác suất, số suất và ngân sách?"
              fields={[reason]}
              tone="go"
            />
          )}
          {c.state === 'APPROVED' && (
            <ActionForm
              endpoint="/api/admin/campaign/activate"
              submitLabel="Kích hoạt chiến dịch"
              confirm="Kích hoạt chiến dịch? Người chơi sẽ có thể nhận điểm và quà thật trong thời gian sự kiện."
              fields={[reason]}
              tone="go"
            />
          )}
          {c.state === 'ACTIVE' && (
            <ActionForm
              endpoint="/api/admin/campaign/pause"
              submitLabel="Tạm dừng chương trình"
              confirm="Tạm dừng toàn bộ thao tác của người chơi?"
              tone="danger"
              fields={[reason, { name: 'publicNotice', label: 'Thông báo công khai', type: 'textarea', required: true, placeholder: 'VD: Hệ thống đang bảo trì, vui lòng quay lại sau 30 phút.' }]}
            />
          )}
          {c.state === 'PAUSED' && <ActionForm endpoint="/api/admin/campaign/resume" submitLabel="Tiếp tục chương trình" fields={[reason]} tone="go" />}
          {(c.state === 'ACTIVE' || c.state === 'PAUSED') && (
            <ActionForm endpoint="/api/admin/campaign/end" submitLabel="Kết thúc chiến dịch" confirm="Kết thúc chiến dịch là không thể hoàn tác. Tiếp tục?" fields={[reason]} tone="danger" />
          )}
        </div>
      ) : (
        <p className="text-sm text-mist">Chỉ Owner được thay đổi trạng thái chiến dịch.</p>
      )}

      <section>
        <h2 className="mb-2 font-bold">Bảng quà cuối (chỉ đọc)</h2>
        <Table head={['Mã', 'Phần thưởng', 'Tier', 'Số suất', 'Trọng số (bp)', 'Tỷ lệ ban đầu']}>
          {FINAL_REWARDS.map((f) => (
            <tr key={f.code}>
              <td className="px-3 py-2 font-mono text-xs">{f.code}</td>
              <td className="px-3 py-2">{f.name}</td>
              <td className="px-3 py-2">{f.tier}</td>
              <td className="px-3 py-2 tabular-nums">{f.quantity ?? 'Không giới hạn suất'}</td>
              <td className="px-3 py-2 tabular-nums">{f.weightBp}</td>
              <td className="px-3 py-2 tabular-nums">{(f.weightBp / 100).toFixed(1)}%</td>
            </tr>
          ))}
        </Table>
        <p className="mt-2 text-xs text-mist">
          Ngưỡng quà cuối: {POINTS.finalThreshold} điểm + đủ {POINTS.levelsRequiredForFinal} màn. Mốc: {MILESTONES.map((m) => `${m.label} ${m.points}`).join(' • ')}.
        </p>
      </section>
    </div>
  );
}

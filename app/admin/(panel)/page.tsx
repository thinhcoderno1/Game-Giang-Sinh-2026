import { getAdmin } from '@/lib/admin/auth';
import { getOverview } from '@/lib/admin/services';
import { PageTitle, Stat, Table } from '../_components/ui';

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const mmss = (sec: number | null) => (sec === null ? '—' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);

export default async function AdminOverview() {
  const o = await getOverview(await getAdmin());
  return (
    <div className="space-y-8">
      <PageTitle title="Tổng quan chương trình" sub={`Trạng thái: ${o.campaign.state} • Cấu hình ${o.campaign.configVersion} ${o.campaign.approved ? '(đã phê duyệt)' : '(CHƯA phê duyệt)'}`} />
      {o.campaign.state === 'PAUSED' && <p className="rounded-lg border border-noel-400/40 bg-noel-600/20 p-3 text-sm">Đang tạm dừng: {o.campaign.pausedReason}</p>}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Tài khoản tham gia" value={o.participants} />
        <Stat label="Đã xác minh tài khoản" value={o.verified} />
        <Stat label="Tài khoản Game đã tạo" value={o.accountsCreated} hint="Đăng ký email/mật khẩu hoặc Google" />
        <Stat label="Bắt đầu màn 1" value={o.levelFunnel.find((l) => l.level === 1)?.started ?? 0} />
        <Stat label="Lượt mặc định đã cấp" value={o.runGrants.defaultGranted} />
        <Stat label="Lượt bổ sung (referral)" value={o.runGrants.referralGranted} hint={`Đã dùng ${o.runGrants.usedReferral}`} />
        <Stat label="Lượt đã dùng / hoàn thành 8 màn" value={`${o.runGrants.used} / ${o.runGrants.completed}`} />
        <Stat label="Đã nhận quà cuối" value={o.runGrants.finalClaimed} />
        <Stat label="Yêu cầu đổi quà chờ xử lý" value={o.redemptionsPending} />
        <Stat label="Minigame đã hoàn thành" value={o.challengesCompleted} hint="Tổng trên mọi lượt chơi" />
        <Stat label="Hồ sơ gian lận mở" value={o.fraudOpen} hint={`${o.participantsInReview} tài khoản đang rà soát`} />
        <Stat label="Doanh thu / đơn hàng" value={<span className="text-base text-mist">Chưa có dữ liệu</span>} hint="Chưa tích hợp billing — không hiển thị số 0 giả" />
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Phễu màn chơi</h2>
        <p className="mb-2 text-xs text-mist">Số lượt chơi đã bắt đầu / hoàn thành đủ 3 minigame của từng màn. Thời gian là trung vị mỗi minigame của màn.</p>
        <Table head={['Màn', 'Lượt bắt đầu', 'Lượt hoàn thành màn', 'Tỷ lệ', 'Thời gian giải trung vị']} empty={o.levelFunnel.length === 0}>
          {o.levelFunnel.map((l) => (
            <tr key={l.level}>
              <td className="px-3 py-2">{l.level}</td>
              <td className="px-3 py-2 tabular-nums">{l.started}</td>
              <td className="px-3 py-2 tabular-nums">{l.completed}</td>
              <td className="px-3 py-2 tabular-nums">{pct(l.completionRate)}</td>
              <td className="px-3 py-2 tabular-nums">{mmss(l.medianSolveSec)}</td>
            </tr>
          ))}
        </Table>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-2 text-lg font-bold">Hoàn thành theo minigame</h2>
          <Table head={['Màn', 'Minigame', 'Bắt đầu', 'Hoàn thành', 'Tỷ lệ', 'Trung vị']} empty={o.challengeFunnel.length === 0}>
            {o.challengeFunnel.map((s) => (
              <tr key={`${s.level}-${s.stage}`}>
                <td className="px-3 py-2">{s.level}</td>
                <td className="px-3 py-2">{s.stage}</td>
                <td className="px-3 py-2 tabular-nums">{s.started}</td>
                <td className="px-3 py-2 tabular-nums">{s.completed}</td>
                <td className="px-3 py-2 tabular-nums">{pct(s.completionRate)}</td>
                <td className="px-3 py-2 tabular-nums">{mmss(s.medianSolveSec)}</td>
              </tr>
            ))}
          </Table>
        </div>
        <div>
          <h2 className="mb-2 text-lg font-bold">Referral theo trạng thái</h2>
          <Table head={['Trạng thái', 'Số lượng']}>
            {['PENDING', 'VERIFIED', 'QUALIFIED', 'REVIEW', 'REJECTED'].map((s) => (
              <tr key={s}>
                <td className="px-3 py-2">{s}</td>
                <td className="px-3 py-2 tabular-nums">{o.referrals[s] ?? 0}</td>
              </tr>
            ))}
          </Table>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Tồn kho quà giới hạn</h2>
        <Table head={['Mã', 'Phần thưởng', 'Ban đầu', 'Còn lại', 'Đã cấp']}>
          {o.inventory.map((i) => (
            <tr key={i.code}>
              <td className="px-3 py-2 font-mono text-xs">{i.code}</td>
              <td className="px-3 py-2">{i.name}</td>
              <td className="px-3 py-2 tabular-nums">{i.initial}</td>
              <td className="px-3 py-2 tabular-nums">{i.remaining}</td>
              <td className="px-3 py-2 tabular-nums">{i.initial - i.remaining}</td>
            </tr>
          ))}
        </Table>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Quà đã cấp theo loại</h2>
        <Table head={['Nguồn', 'Mã', 'Phần thưởng', 'Tier', 'Đã cấp', 'Chưa đổi', 'Đang đổi', 'Đã đổi', 'Hết hạn']}>
          {o.rewardsByType.map((r) => (
            <tr key={r.code}>
              <td className="px-3 py-2 text-xs text-mist">{r.source}</td>
              <td className="px-3 py-2 font-mono text-xs">{r.code}</td>
              <td className="px-3 py-2">{r.name}</td>
              <td className="px-3 py-2">{r.tier}</td>
              <td className="px-3 py-2 tabular-nums">{r.granted}</td>
              <td className="px-3 py-2 tabular-nums">{r.available}</td>
              <td className="px-3 py-2 tabular-nums">{r.redeeming}</td>
              <td className="px-3 py-2 tabular-nums">{r.redeemed}</td>
              <td className="px-3 py-2 tabular-nums">{r.expired}</td>
            </tr>
          ))}
        </Table>
      </section>
    </div>
  );
}

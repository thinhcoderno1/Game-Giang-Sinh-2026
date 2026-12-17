import { PageTitle } from '../../_components/ui';

const TYPES = [
  ['players', 'Người chơi', 'ACTIVE, REVIEW, BLOCKED'],
  ['referrals', 'Referral', 'PENDING, VERIFIED, QUALIFIED, REVIEW, REJECTED'],
  ['rewards', 'Quà đã cấp', 'AVAILABLE, REDEEMING, REDEEMED, EXPIRED, REVIEW, CANCELLED'],
  ['redemptions', 'Yêu cầu đổi quà', 'PENDING, PROCESSING, REDEEMED, REJECTED'],
  ['challenges', 'Hoàn thành theo màn × minigame', ''],
] as const;

export default function ExportPage() {
  return (
    <div className="space-y-4">
      <PageTitle
        title="Xuất dữ liệu CSV"
        sub="File không chứa token, seed, IP hay ghi chú tự do. Ô có nguy cơ công thức (=, +, -, @) được vô hiệu hóa. Mỗi lần xuất được ghi audit."
      />
      {TYPES.map(([type, label, statuses]) => (
        <form key={type} action={`/api/admin/export/${type}`} method="get" className="rack flex flex-wrap items-end gap-3 p-4">
          <div className="w-44 font-bold">{label}</div>
          <label className="text-sm">
            <span className="mb-1 block text-xs text-mist">Từ ngày</span>
            <input type="date" name="from" className="h-10 rounded-lg border border-signal/20 bg-night-900 px-2" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-xs text-mist">Đến ngày</span>
            <input type="date" name="to" className="h-10 rounded-lg border border-signal/20 bg-night-900 px-2" />
          </label>
          {statuses && (
            <label className="text-sm">
              <span className="mb-1 block text-xs text-mist">Trạng thái ({statuses})</span>
              <input name="status" maxLength={30} className="h-10 w-40 rounded-lg border border-signal/20 bg-night-900 px-2" />
            </label>
          )}
          <button className="btn btn-secondary !min-h-10" type="submit">
            Tải CSV
          </button>
        </form>
      ))}
    </div>
  );
}

import { notFound } from 'next/navigation';
import { getAdmin } from '@/lib/admin/auth';
import { getPlayer } from '@/lib/admin/services';
import { AppError } from '@/lib/server/errors';
import { ActionForm } from '../../../_components/ActionForm';
import { ResetLinkButton } from '../../../_components/ResetLinkButton';
import { POINTS } from '@/lib/campaign/definition';
import { PageTitle, SignalTable, StateChip, Table, fmtDate } from '../../../_components/ui';

export default async function PlayerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const admin = await getAdmin();
  let p: Awaited<ReturnType<typeof getPlayer>>;
  try {
    p = await getPlayer(admin, id);
  } catch (e) {
    if (e instanceof AppError && e.code === 'NOT_FOUND') notFound();
    throw e;
  }
  const canOperate = admin?.role === 'OWNER' || admin?.role === 'OPERATOR';
  return (
    <div className="space-y-6">
      <PageTitle
        title={p.user.displayName ?? p.user.account}
        sub={`${p.user.account} • ${p.user.emailVerified ? 'Đã xác minh tài khoản' : 'Chưa xác minh tài khoản'} • Tạo tài khoản ${fmtDate(p.user.firstSeenAt)} • Đăng nhập gần nhất ${fmtDate(p.user.lastLoginAt)}`}
      />
      <div className="rack flex flex-wrap items-center gap-4 p-4">
        <span>
          Trạng thái tham gia: <StateChip s={p.participant.status} />
        </span>
        <span className="text-sm">
          Điểm rủi ro: <b className="tabular-nums">{p.participant.riskScore}</b>
        </span>
        <span className="text-sm text-mist">Đăng nhập: {[p.user.hasPassword && 'mật khẩu', p.user.googleLinked && 'Google'].filter(Boolean).join(' + ') || '—'}</span>
        {p.user.accountStatus !== 'ACTIVE' && <span className="text-sm text-noel-400">Tài khoản bị khóa</span>}
        <span className="text-sm text-mist">Mã giới thiệu: {p.participant.referralCode}</span>
        <span className="text-sm text-mist">Tham gia: {fmtDate(p.participant.joinedAt)}</span>
      </div>
      {canOperate && (
        <div className="rack p-4">
          <ActionForm
            endpoint={`/api/admin/players/${p.user.id}/status`}
            submitLabel="Cập nhật trạng thái"
            confirm="Xác nhận thay đổi trạng thái tham gia của người chơi này?"
            fields={[
              {
                name: 'status',
                label: 'Trạng thái',
                type: 'select',
                options: [
                  { value: 'BLOCKED', label: 'Khóa (BLOCKED)' },
                  { value: 'REVIEW', label: 'Rà soát (REVIEW)' },
                  { value: 'ACTIVE', label: 'Mở lại (ACTIVE)' },
                ],
              },
              { name: 'reason', label: 'Lý do (bắt buộc)', type: 'textarea', required: true },
            ]}
          />
        </div>
      )}
      {canOperate && p.user.hasPassword && p.user.accountStatus === 'ACTIVE' && (
        <div className="rack p-4">
          <h2 className="mb-1 font-bold">Hỗ trợ quên mật khẩu</h2>
          <p className="mb-3 text-sm text-mist">Chỉ tạo link sau khi đã xác minh người yêu cầu là chủ tài khoản (qua kênh hỗ trợ). Đặt lại bằng link này không tính là xác minh tài khoản.</p>
          <ResetLinkButton userId={p.user.id} email={p.user.account} />
        </div>
      )}
      <section>
        <h2 className="mb-2 font-bold">Lượt chơi</h2>
        <Table head={['#', 'Nguồn', 'Trạng thái', 'Minigame xong', 'Màn xong', 'Điểm lượt', 'Bắt đầu', 'Nhận quà cuối']} empty={p.runs.length === 0}>
          {p.runs.map((r) => (
            <tr key={r.id}>
              <td className="px-3 py-2">{r.runNumber}</td>
              <td className="px-3 py-2 text-xs">{r.source}</td>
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
      </section>
      <section>
        <h2 className="mb-2 font-bold">Quà</h2>
        <Table head={['Nguồn', 'Phần thưởng', 'Tier', 'Trạng thái', 'Đổi quà', 'Cấp lúc', 'Hết hạn']} empty={p.rewards.length === 0}>
          {p.rewards.map((g) => (
            <tr key={g.id}>
              <td className="px-3 py-2 text-xs">{g.source}</td>
              <td className="px-3 py-2">{g.name}</td>
              <td className="px-3 py-2">{g.tier}</td>
              <td className="px-3 py-2">
                <StateChip s={g.status} />
              </td>
              <td className="px-3 py-2 text-xs">{g.redemption ?? '—'}</td>
              <td className="px-3 py-2 text-xs">{fmtDate(g.grantedAt)}</td>
              <td className="px-3 py-2 text-xs">{fmtDate(g.expiresAt)}</td>
            </tr>
          ))}
        </Table>
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rack p-4 text-sm">
          <h2 className="mb-2 font-bold">Referral (người mời)</h2>
          {Object.keys(p.referralsAsInviter).length === 0 ? (
            <p className="text-mist">Chưa mời ai.</p>
          ) : (
            Object.entries(p.referralsAsInviter).map(([k, v]) => (
              <p key={k}>
                {k}: {String(v)}
              </p>
            ))
          )}
          <p className="mt-2 text-mist">Được mời: {p.invitedBy ? `có (${p.invitedBy.status})` : 'không'}</p>
        </div>
        <div className="rack p-4 text-sm">
          <h2 className="mb-2 font-bold">Hồ sơ rủi ro</h2>
          {p.fraud.length === 0 ? (
            <p className="text-mist">Không có.</p>
          ) : (
            p.fraud.map((f) => (
              <p key={f.id}>
                {f.reasonCode} — <StateChip s={f.state} /> {fmtDate(f.createdAt)}
              </p>
            ))
          )}
        </div>
      </section>
      <section>
        <h2 className="mb-2 font-bold">Tín hiệu rủi ro</h2>
        <p className="mb-2 text-xs text-mist">Chỉ dùng để xếp hàng rà soát; không ảnh hưởng tỷ lệ trúng thưởng. Không công khai cho người chơi.</p>
        <SignalTable signals={p.signals} />
      </section>
    </div>
  );
}

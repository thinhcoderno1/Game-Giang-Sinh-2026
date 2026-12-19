import type { Metadata } from 'next';
import Link from 'next/link';
import { Dato } from '@/components/brand/Dato';
import { PublicShell, supportUrl } from '@/components/campaign/PublicShell';
import { CAMPAIGN, CONFIG_VERSION, FINAL_REWARDS, LEVELS, MILESTONES, MILESTONE_SCOPE, POINTS, REFERRAL, RULES_VERSION } from '@/lib/campaign/definition';
import { getCampaign } from '@/lib/campaign/service';
import { formatDateTimeVi, formatExpiryVi, formatLocalDateVi, toLocalDate } from '@/lib/campaign/time';
import { getEnv } from '@/lib/env';

export const metadata: Metadata = {
  title: 'Thể lệ chương trình',
  description: `Thể lệ ${CAMPAIGN.name}: thời gian, quà cột mốc, kho quà cuối, điều kiện tham gia, cách chơi, lượt chơi và mời bạn bè.`,
  alternates: { canonical: '/rules' },
};
export const dynamic = 'force-dynamic';

const TOC = [
  { id: 'thoi-gian', t: 'Thời gian chương trình' },
  { id: 'cot-moc', t: 'Cột mốc và kho quà cuối' },
  { id: 'dieu-kien', t: 'Điều kiện tham gia' },
  { id: 'dang-ky', t: 'Đăng ký tài khoản' },
  { id: 'cach-choi', t: 'Cách chơi một lượt' },
  { id: 'luot-choi', t: 'Lượt chơi' },
  { id: 'moi-ban', t: 'Mời bạn bè' },
  { id: 'ra-soat', t: 'Chống gian lận & rà soát' },
  { id: 'su-dung', t: 'Nhận & sử dụng quà' },
  { id: 'dieu-khoan', t: 'Điều khoản chung' },
] as const;

function H2({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h2>
      <span className="doc-num">{String(n).padStart(2, '0')}</span>
      {children}
    </h2>
  );
}

/** Thể lệ V2 sinh từ cấu hình (lib/campaign/definition.ts) — không viết tay số liệu để tránh lệch với backend. */
export default async function RulesPage() {
  const c = await getCampaign();
  const env = getEnv();
  const approved = !!c.configApprovedAt && !c.configApprovedBy?.startsWith('DEV');
  const support = supportUrl();
  const register = env.PORTAL_REGISTER_URL || null;

  const levelCount = LEVELS.length;
  const intermediate = MILESTONES.filter((m) => !m.requiresAllLevels);
  const finalMs = MILESTONES.find((m) => m.requiresAllLevels);
  const freeRewards = FINAL_REWARDS.filter((r) => r.isFree);
  const vouchers = FINAL_REWARDS.filter((r) => !r.isFree);

  return (
    <PublicShell current="rules">
      <header className="doc-hero">
        <div>
          <p className="doc-kicker">Thể lệ chương trình</p>
          <h1 className="doc-title">{CAMPAIGN.name}</h1>
          <p className="doc-meta">
            {CAMPAIGN.subheadline} · Phiên bản thể lệ {RULES_VERSION} (cấu hình {CONFIG_VERSION})
          </p>
        </div>
        <div className="doc-hero-dato">
          <Dato kind="def" pose="point" size={130} label="DATO" />
        </div>
      </header>

      {!approved && (
        <div role="note" className="doc-draft">
          <b>BẢN NHÁP — chờ InterData phê duyệt.</b> Một số điều kiện quà (danh sách sản phẩm, chu kỳ, thủ tục nhận) còn đang chờ xác nhận và có thể được cập nhật trước khi chương trình chính thức mở.
        </div>
      )}

      <div className="doc-layout">
        <nav className="doc-toc" aria-label="Mục lục thể lệ">
          <p className="doc-toc-title">Mục lục</p>
          <ol>
            {TOC.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.t}</a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="doc">
          <section id="thoi-gian">
            <H2 n={1}>Thời gian chương trình</H2>
            <ul>
              <li>
                Chương trình diễn ra <b>đến hết ngày {formatLocalDateVi(toLocalDate(new Date(c.endAt.getTime() - 1)))}</b> (kết thúc lúc {formatDateTimeVi(c.endAt)}, giờ Việt Nam, GMT+7). Mọi mốc thời gian được tính theo giờ máy chủ của chương trình.
              </li>
              <li>Sau thời điểm kết thúc, không thể chơi tiếp, không ghi nhận thêm lượt mời và không mở thêm kho quà cuối.</li>
              <li>Mã voucher có hiệu lực <b>{formatExpiryVi(c.redeemUntil)}</b> theo giờ Việt Nam.</li>
            </ul>
          </section>

          <section id="cot-moc">
            <H2 n={2}>Cột mốc và kho quà cuối</H2>
            <p>Mỗi cột mốc có một phần quà. Đi hết hành trình để mở kho quà cuối, nơi có các phần thưởng giá trị nhất của chương trình.</p>
            <table className="doc-table">
              <thead>
                <tr>
                  <th scope="col">Mốc</th>
                  <th scope="col">Điểm</th>
                  <th scope="col">Quà</th>
                </tr>
              </thead>
              <tbody>
                {intermediate.map((m) => (
                  <tr key={m.key}>
                    <td>{m.label}</td>
                    <td className="num">{m.points}</td>
                    <td>{m.name}</td>
                  </tr>
                ))}
                {finalMs && (
                  <tr className="bg-brand-100">
                    <td>{finalMs.label}</td>
                    <td className="num"><b>{finalMs.points}</b></td>
                    <td><a href="#giai-thuong">Mở kho quà cuối</a></td>
                  </tr>
                )}
              </tbody>
            </table>
            {MILESTONE_SCOPE === 'ACCOUNT' && (
              <p>Mỗi quà cột mốc chỉ được nhận <b>một lần trên mỗi tài khoản trong toàn chương trình</b>, dù tài khoản chơi bao nhiêu lượt.</p>
            )}

            <h3 id="giai-thuong" className="scroll-mt-4">Kho quà cuối</h3>
            {finalMs && (
              <p>Đạt <b>{finalMs.points} điểm</b> và hoàn thành đủ <b>{POINTS.totalChallenges} màn</b> trong cùng một lượt để mở kho quà cuối. Mỗi lượt đủ điều kiện được mở kho một lần và nhận một phần quà ngẫu nhiên.</p>
            )}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-quest-line bg-quest-canvas p-4">
                <h4 className="font-bold text-quest-ink">Dịch vụ miễn phí 3 tháng</h4>
                <ul role="list">
                  {freeRewards.map((r) => (
                    <li key={r.code}>{r.name}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-quest-line bg-quest-canvas p-4">
                <h4 className="font-bold text-quest-ink">Voucher VPS và Cloud Server</h4>
                <ul role="list">
                  {vouchers.map((r) => (
                    <li key={r.code}>{r.name}</li>
                  ))}
                </ul>
              </div>
            </div>
            <ul>
              <li>Mỗi tài khoản nhận tối đa một phần quà dịch vụ miễn phí trong toàn chương trình.</li>
              <li>Máy chủ xác định kết quả mở kho. Kết quả đã cấp không bị thay đổi.</li>
              <li>Điều kiện áp dụng chi tiết của từng quà hiển thị trong Kho quà sau khi đăng nhập.</li>
            </ul>
          </section>

          <section id="dieu-kien">
            <H2 n={3}>Điều kiện tham gia</H2>
            <ul>
              <li>Đăng ký <b>tài khoản Game DATO Christmas Quest</b> bằng email và mật khẩu. Không cần tài khoản Portal InterData để tham gia.</li>
              <li>Đăng ký xong là <b>chơi được ngay</b>. Bạn cần <b>xác minh email</b> một lần để <b>nhận quà và mời bạn bè</b>. Bạn có thể xác minh bằng Google hoặc qua liên kết gửi đến email nếu tính năng này được bật.</li>
              <li>Mỗi người chỉ dùng <b>một tài khoản</b>. Không yêu cầu mua hàng để tham gia; tham gia, chơi và mời bạn bè đều miễn phí.</li>
              <li>Game không bao giờ yêu cầu mật khẩu Portal InterData. Mật khẩu tài khoản Game được mã hóa một chiều (Argon2id), không ai xem được.</li>
            </ul>
          </section>

          <section id="dang-ky">
            <H2 n={4}>Đăng ký tài khoản</H2>
            <ul>
              <li>Chọn “Đăng ký”, nhập họ và tên, email, mật khẩu (tối thiểu 8 ký tự) và đồng ý Điều khoản tham gia & Chính sách bảo mật.</li>
              <li>Bạn có thể bắt đầu chơi và tích điểm ngay sau khi đăng ký. Xác minh email theo <a href="#dieu-kien">điều kiện tham gia</a> để nhận quà và lấy đường dẫn mời bạn bè.</li>
              <li>Quên mật khẩu: liên hệ bộ phận hỗ trợ InterData. Nhân sự xác minh bạn là chủ tài khoản rồi gửi liên kết đặt lại mật khẩu (dùng 1 lần, có thời hạn).</li>
              <li>Nếu bạn được bạn bè mời, hãy mở đường dẫn mời trước khi đăng ký để lời mời được ghi nhận theo <a href="#moi-ban">thể lệ mời bạn bè</a>.</li>
              <li>
                Dùng <b>tài khoản Portal InterData</b> khi nhập voucher cho dịch vụ đủ điều kiện.{' '}
                {register ? (
                  <>
                    Chưa có tài khoản? <a href={register} target="_blank" rel="noopener noreferrer">Đăng ký Portal InterData</a>.
                  </>
                ) : (
                  <>Nếu cần trợ giúp, vui lòng liên hệ <a href={support} target="_blank" rel="noopener noreferrer">bộ phận hỗ trợ InterData</a>.</>
                )}
              </li>
            </ul>
          </section>

          <section id="cach-choi">
            <H2 n={5}>Cách chơi một lượt</H2>
            <div className="doc-facts">
              <div className="doc-fact"><b>{levelCount} màn</b><span>mỗi màn 1 minigame logic</span></div>
              <div className="doc-fact"><b>+{POINTS.challengeComplete} điểm</b><span>mỗi màn hoàn thành</span></div>
              <div className="doc-fact"><b>{POINTS.maxPerRun} điểm</b><span>tối đa mỗi lượt chơi</span></div>
            </div>
            <ul>
              <li>Một lượt chơi gồm {levelCount} màn, mỗi màn là 1 minigame logic, chơi <b>tuần tự</b>: hoàn thành màn trước để mở màn sau.</li>
              <li>Tất cả các màn đều có thể chơi ngay trong thời gian chương trình — bạn có thể hoàn thành cả lượt trong một ngày, không phải chờ mở màn theo ngày.</li>
              <li>Mỗi màn hoàn thành được +{POINTS.challengeComplete} điểm và chỉ tính một lần trong một lượt. Tối đa {POINTS.maxPerRun} điểm/lượt.</li>
              <li>Thử thách được hệ thống sinh riêng cho từng lượt chơi; kết quả do máy chủ kiểm tra.</li>
            </ul>
          </section>

          <section id="luot-choi">
            <H2 n={6}>Lượt chơi</H2>
            <ul>
              <li>Mỗi tài khoản có <b>1 lượt chơi mặc định</b>.</li>
              <li>Mời đủ <a href="#moi-ban"><b>{REFERRAL.perExtraRun} bạn hợp lệ</b></a> để nhận thêm <b>1 lượt chơi</b>. Mỗi người có tối đa <b>{REFERRAL.maxRuns} lượt chơi</b>, gồm lượt mặc định và lượt thưởng.</li>
              <li>Mỗi lượt bổ sung là một hành trình mới: chơi lại đủ {POINTS.totalChallenges} màn với bộ đề mới, điểm tính riêng cho lượt đó.</li>
              <li>Mỗi lượt đạt đủ điều kiện được mở kho quà cuối một lần; quà cột mốc vẫn chỉ nhận một lần trên tài khoản.</li>
            </ul>
          </section>

          <section id="moi-ban">
            <H2 n={7}>Mời bạn bè</H2>
            <p>Xác minh email để lấy đường dẫn hoặc mã QR giới thiệu. Để lượt mời được tính <b>hợp lệ</b>, người được mời cần hoàn thành các bước sau.</p>
            <ul>
              <li>Tạo <b>tài khoản Game mới</b> bằng email và mật khẩu sau khi mở đường dẫn mời, trong thời gian chương trình.</li>
              <li><b>Xác minh email</b> theo <a href="#dieu-kien">điều kiện tham gia</a>.</li>
              <li>Hoàn thành <b>{REFERRAL.qualifyingLevels} màn đầu tiên</b> trong cùng một lượt chơi.</li>
              <li>Vượt qua bước <a href="#ra-soat">kiểm tra chống gian lận</a>.</li>
            </ul>
            <ul>
              <li>Không tính tài khoản đã tồn tại trước khi mở đường dẫn mời (đăng nhập lại hay đăng ký lại cùng email đều không tạo lượt mời mới), tự mời chính mình, tài khoản trùng lặp hoặc tài khoản ảo. Mỗi tài khoản chỉ được ghi nhận một người giới thiệu.</li>
            </ul>
          </section>

          <section id="ra-soat">
            <H2 n={8}>Chống gian lận & rà soát</H2>
            <ul>
              <li>Hệ thống ghi nhận các tín hiệu kỹ thuật để phát hiện hành vi bất thường (xem <Link href="/privacy">Quyền riêng tư</Link>). Tài khoản có dấu hiệu nghi vấn sẽ được <b>rà soát thủ công</b> trước khi lượt mời được tính hoặc quà được cấp.</li>
              <li>Người chơi <b>không bị loại chỉ vì</b> dùng chung địa chỉ IP (ví dụ cùng công ty, cùng mạng gia đình) hay hoàn thành nhanh.</li>
              <li>Việc rà soát <b>không bao giờ thay đổi tỷ lệ trúng thưởng</b>; tỷ lệ là như nhau với mọi lượt đủ điều kiện.</li>
              <li>Dùng công cụ tự động, khai thác lỗi hoặc tạo tài khoản ảo có thể dẫn tới việc không tính lượt mời, tạm khóa tham gia hoặc thu hồi quyền lợi chưa sử dụng, sau khi InterData xác minh.</li>
            </ul>
          </section>

          <section id="su-dung">
            <H2 n={9}>Nhận & sử dụng quà</H2>
            <ul>
              <li>Quà được lưu trong <b>Kho quà của tôi</b>. Sau khi xác minh email, bấm <b>NHẬN QUÀ</b> để voucher được gửi đến email đăng ký.</li>
              <li>Nhập voucher trên Portal InterData theo hướng dẫn trong email. Nếu không thấy email trong Hộp thư đến, hãy kiểm tra mục <b>Quảng cáo / Spam / Thư rác</b>.</li>
              <li>Quà không chuyển nhượng, không quy đổi thành tiền mặt.</li>
              <li>Không cộng dồn; mỗi đơn hàng dùng tối đa một quyền lợi sự kiện. Mức Giảm tính trên giá gốc của gói đủ điều kiện.</li>
            </ul>
          </section>

          <section id="dieu-khoan">
            <H2 n={10}>Điều khoản chung</H2>
            <ul>
              <li>Khi có sự cố kỹ thuật, InterData có thể tạm dừng chương trình và thông báo công khai; kết quả đã cấp được giữ nguyên.</li>
              <li>Mọi thay đổi thể lệ (nếu có) sẽ được cập nhật tại trang này kèm phiên bản mới.</li>
              <li>Mọi thắc mắc hoặc tư vấn, vui lòng liên hệ <a href="https://interdata.vn/">interdata.vn</a> hoặc <a href="tel:1900636822">1900 636 822</a>.</li>
            </ul>
          </section>
        </article>
      </div>
    </PublicShell>
  );
}

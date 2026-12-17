import type { Metadata } from 'next';
import Link from 'next/link';
import { Dato } from '@/components/brand/Dato';
import { PublicShell, supportUrl } from '@/components/campaign/PublicShell';
import { CAMPAIGN, CONFIG_VERSION, FINAL_REWARDS, LEVELS, MILESTONES, MILESTONE_SCOPE, POINTS, REFERRAL, RULES_VERSION } from '@/lib/campaign/definition';
import { getCampaign } from '@/lib/campaign/service';
import { formatDateTimeVi, formatLocalDateVi, toLocalDate } from '@/lib/campaign/time';
import { getEnv } from '@/lib/env';

export const metadata: Metadata = {
  title: 'Thể lệ chương trình',
  description: `Thể lệ ${CAMPAIGN.name}: thời gian, điều kiện tham gia, cách chơi, cột mốc, lượt chơi, mời bạn bè và cơ cấu giải thưởng.`,
  alternates: { canonical: '/rules' },
};
export const dynamic = 'force-dynamic';

const TOC = [
  { id: 'thoi-gian', t: 'Thời gian chương trình' },
  { id: 'dieu-kien', t: 'Điều kiện tham gia' },
  { id: 'dang-ky', t: 'Đăng ký tài khoản' },
  { id: 'cach-choi', t: 'Cách chơi một lượt' },
  { id: 'cot-moc', t: 'Cột mốc & kho quà cuối' },
  { id: 'luot-choi', t: 'Lượt chơi' },
  { id: 'moi-ban', t: 'Mời bạn bè' },
  { id: 'ra-soat', t: 'Chống gian lận & rà soát' },
  { id: 'giai-thuong', t: 'Cơ cấu giải thưởng' },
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
  const limitedVouchers = FINAL_REWARDS.filter((r) => !r.isFree && r.quantity !== null);
  const commons = FINAL_REWARDS.filter((r) => r.quantity === null);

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
              <li>Hạn sử dụng quà: trước {formatDateTimeVi(c.redeemUntil)}, trừ khi điều kiện của từng quà ghi khác.</li>
            </ul>
          </section>

          <section id="dieu-kien">
            <H2 n={2}>Điều kiện tham gia</H2>
            <ul>
              <li>Có <b>tài khoản Game DATO Christmas Quest</b> (đăng ký bằng email + mật khẩu, hoặc “Tiếp tục với Google”). Không cần tài khoản Portal InterData để tham gia.</li>
              <li>Đăng ký xong là <b>chơi được ngay</b>. Để <b>mở kho quà cuối, gửi yêu cầu dùng quà</b> và để <b>lượt mời được tính</b>, tài khoản cần được <b>xác minh một lần bằng tài khoản Google</b> (mỗi tài khoản Google chỉ xác minh được một tài khoản Game). Đăng ký bằng Google thì đã xác minh sẵn.</li>
              <li>Mỗi người chỉ dùng <b>một tài khoản</b>. Không yêu cầu mua hàng để tham gia; tham gia, chơi và mời bạn bè đều miễn phí.</li>
              <li>Game không bao giờ yêu cầu mật khẩu Portal InterData. Mật khẩu tài khoản Game được mã hóa một chiều (Argon2id), không ai xem được.</li>
            </ul>
          </section>

          <section id="dang-ky">
            <H2 n={3}>Đăng ký tài khoản</H2>
            <ul>
              <li>Chọn “Đăng ký”, nhập họ và tên, email, mật khẩu (tối thiểu 8 ký tự) và đồng ý Điều khoản tham gia & Chính sách bảo mật — hoặc chọn “Tiếp tục với Google”.</li>
              <li>Không cần xác thực email để bắt đầu chơi và tích điểm. Xác minh tài khoản (bằng Google) chỉ cần khi nhận quà và để lượt mời được tính — xem mục 2.</li>
              <li>Quên mật khẩu: liên hệ bộ phận hỗ trợ InterData. Nhân sự xác minh bạn là chủ tài khoản rồi gửi liên kết đặt lại mật khẩu (dùng 1 lần, có thời hạn).</li>
              <li>Nếu bạn được bạn bè mời, hãy mở đường dẫn mời trước khi đăng ký để lời mời được ghi nhận (xem mục 7).</li>
              <li>
                <b>Tài khoản Portal InterData</b> chỉ cần khi nhận quà được cấp trực tiếp vào Portal (dịch vụ FREE, thêm SSD, thêm ngày sử dụng).{' '}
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
            <H2 n={4}>Cách chơi một lượt</H2>
            <div className="doc-facts">
              <div className="doc-fact"><b>{levelCount} màn</b><span>mỗi màn {POINTS.challengesPerLevel} minigame logic</span></div>
              <div className="doc-fact"><b>{POINTS.totalChallenges} minigame</b><span>+{POINTS.challengeComplete} điểm mỗi minigame hoàn thành</span></div>
              <div className="doc-fact"><b>{POINTS.maxPerRun} điểm</b><span>tối đa mỗi lượt chơi</span></div>
            </div>
            <ul>
              <li>Một lượt chơi gồm {levelCount} màn × {POINTS.challengesPerLevel} minigame = {POINTS.totalChallenges} minigame, chơi <b>tuần tự</b>: hoàn thành minigame trước để mở minigame sau, hoàn thành màn trước để mở màn sau.</li>
              <li>Tất cả các màn đều có thể chơi ngay trong thời gian chương trình — bạn có thể hoàn thành cả lượt trong một ngày, không phải chờ mở màn theo ngày.</li>
              <li>Mỗi minigame hoàn thành được +{POINTS.challengeComplete} điểm và chỉ tính một lần trong một lượt. Tối đa {POINTS.maxPerRun} điểm/lượt.</li>
              <li>Thử thách được hệ thống sinh riêng cho từng lượt chơi; kết quả do máy chủ kiểm tra.</li>
            </ul>
          </section>

          <section id="cot-moc">
            <H2 n={5}>Cột mốc & kho quà cuối</H2>
            <p>Khi điểm của một lượt chơi đạt các mốc sau, bạn nhận quà cột mốc tương ứng:</p>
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
              </tbody>
            </table>
            <ul>
              {MILESTONE_SCOPE === 'ACCOUNT' && (
                <li>Mỗi quà cột mốc chỉ được nhận <b>một lần trên mỗi tài khoản trong toàn chương trình</b>, dù tài khoản chơi bao nhiêu lượt.</li>
              )}
              {finalMs && (
                <li>
                  Đạt <b>{finalMs.points} điểm</b> và hoàn thành đủ <b>{POINTS.totalChallenges} minigame</b> của lượt chơi để mở khóa <b>kho quà cuối</b>. Mỗi lượt đủ điều kiện mở kho một lần và nhận 1 phần quà cuối.
                </li>
              )}
              <li>Kết quả mở kho quà cuối do máy chủ xác định ngẫu nhiên; kết quả đã cấp không bị thay đổi.</li>
            </ul>
          </section>

          <section id="luot-choi">
            <H2 n={6}>Lượt chơi</H2>
            <ul>
              <li>Mỗi tài khoản có <b>1 lượt chơi mặc định</b>.</li>
              <li>Cứ mỗi <b>{REFERRAL.perExtraRun} lượt mời hợp lệ</b> (mục 7), tài khoản nhận thêm 1 lượt chơi. Không giới hạn số lượt chơi bổ sung.</li>
              <li>Mỗi lượt bổ sung là một hành trình mới: chơi lại đủ {POINTS.totalChallenges} minigame với bộ thử thách mới, điểm tính riêng cho lượt đó.</li>
              <li>Mỗi lượt đạt đủ điều kiện được mở kho quà cuối một lần; quà cột mốc vẫn chỉ nhận một lần trên tài khoản.</li>
            </ul>
          </section>

          <section id="moi-ban">
            <H2 n={7}>Mời bạn bè</H2>
            <p>Một lượt mời được tính là <b>hợp lệ</b> khi người được mời đáp ứng đủ:</p>
            <ul>
              <li>Tạo <b>tài khoản Game mới</b> (email hoặc Google) sau khi mở đường dẫn mời, trong thời gian chương trình.</li>
              <li>Đã <b>xác minh tài khoản</b> (bằng Google) theo mục 2.</li>
              <li>Hoàn thành <b>toàn bộ màn 1</b> ({POINTS.challengesPerLevel} minigame) trong game.</li>
              <li>Vượt qua bước kiểm tra chống gian lận (mục 8).</li>
            </ul>
            <ul>
              <li>Không có quà trung gian cho từng lượt mời; quyền lợi duy nhất là thêm 1 lượt chơi cho mỗi {REFERRAL.perExtraRun} lượt mời hợp lệ.</li>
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

          {/*
            Cơ cấu giải thưởng. Quyết định người quản lý 17/12/2026: KHÔNG hiển thị số lượng quà cho người chơi (chỉ ghi "số lượng có hạn").
            Pháp chế InterData cần xác nhận yêu cầu công bố số lượng giải khi đăng ký khuyến mại (OI-R-02).
          */}
          <section id="giai-thuong">
            <H2 n={9}>Cơ cấu giải thưởng</H2>
            <p>Quà cuối gồm các quà có số lượng giới hạn và các quà không giới hạn số lượng:</p>
            <div className="doc-scroll">
              <table className="doc-table">
                <thead>
                  <tr>
                    <th scope="col">Giải</th>
                    <th scope="col">Số lượng</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      Dịch vụ FREE 3 tháng
                      <ul>
                        {freeRewards.map((r) => (
                          <li key={r.code}>{r.name}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="num">Có hạn</td>
                  </tr>
                  {limitedVouchers.map((r) => (
                    <tr key={r.code}>
                      <td>{r.name}</td>
                      <td className="num">Có hạn</td>
                    </tr>
                  ))}
                  <tr>
                    <td>
                      Voucher phổ thông (tỷ lệ trúng cao)
                      <ul>
                        {commons.map((r) => (
                          <li key={r.code}>{r.name}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="num">Không giới hạn</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ul>
              <li>Mỗi tài khoản nhận tối đa 1 quà dịch vụ FREE trong toàn chương trình.</li>
              <li>Khi một quà giới hạn đã hết suất, lượt mở kho sẽ nhận quà trong nhóm không giới hạn. Chương trình không cam kết toàn bộ suất giới hạn sẽ được trao hết.</li>
              <li>Điều kiện áp dụng chi tiết của từng quà hiển thị trong Kho quà sau khi đăng nhập.</li>
            </ul>
          </section>

          <section id="su-dung">
            <H2 n={10}>Nhận & sử dụng quà</H2>
            <ul>
              <li>Quà được lưu trong Kho quà gắn với tài khoản Game. Mã voucher hiển thị trong Kho quà sau khi bạn <b>xác minh tài khoản</b> (mục 2); nhập mã khi đặt hàng trên InterData.</li>
              <li>Voucher giảm từ 50% trở xuống dùng <b>mã chung</b> cho từng loại quà. Voucher giảm từ 60% trở lên dùng <b>mã riêng</b> cho mỗi lượt trúng, chỉ dùng một lần.</li>
              <li>Dịch vụ FREE 3 tháng được cấp trực tiếp vào tài khoản Portal: gửi yêu cầu nhận quà kèm <b>email tài khoản Portal InterData</b>. Yêu cầu ở trạng thái <b>“Chờ xác minh”</b> cho tới khi nhân sự InterData đối soát; cần hỗ trợ, liên hệ <a href={support} target="_blank" rel="noopener noreferrer">bộ phận hỗ trợ InterData</a>.</li>
              <li>Quà không chuyển nhượng, không quy đổi thành tiền mặt.</li>
              <li>Không cộng dồn; mỗi đơn hàng dùng tối đa một quyền lợi sự kiện. Mức Giảm tính trên giá gốc của gói đủ điều kiện.</li>
            </ul>
          </section>

          <section id="dieu-khoan">
            <H2 n={11}>Điều khoản chung</H2>
            <ul>
              <li>Khi có sự cố kỹ thuật, InterData có thể tạm dừng chương trình và thông báo công khai; kết quả đã cấp được giữ nguyên.</li>
              <li>Mọi thay đổi thể lệ (nếu có) sẽ được cập nhật tại trang này kèm phiên bản mới.</li>
              <li>Thắc mắc và khiếu nại vui lòng gửi qua <a href={support} target="_blank" rel="noopener noreferrer">kênh hỗ trợ chính thức của InterData</a>.</li>
            </ul>
          </section>
        </article>
      </div>
    </PublicShell>
  );
}

import type { Metadata } from 'next';
import { PublicShell, supportUrl } from '@/components/campaign/PublicShell';
import { CAMPAIGN } from '@/lib/campaign/definition';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Quyền riêng tư',
  description: `Dữ liệu ${CAMPAIGN.name} xử lý, mục đích sử dụng và danh sách cookie.`,
  alternates: { canonical: '/privacy' },
};

const TOC = [
  { id: 'du-lieu', t: 'Dữ liệu chúng tôi xử lý' },
  { id: 'khong-thu-thap', t: 'Dữ liệu không thu thập' },
  { id: 'muc-dich', t: 'Mục đích sử dụng' },
  { id: 'cookie', t: 'Cookie & lưu trữ trình duyệt' },
  { id: 'lien-he', t: 'Liên hệ' },
] as const;

const COOKIES = [
  { name: 'dq_session', kind: 'Cookie', purpose: 'Phiên đăng nhập tài khoản Game (HttpOnly). "Ghi nhớ đăng nhập": 30 ngày; nếu không: hết khi đóng trình duyệt.', need: 'Bắt buộc' },
  { name: 'dq_csrf', kind: 'Cookie', purpose: 'Mã chống giả mạo yêu cầu (CSRF) cho mọi thao tác ghi.', need: 'Bắt buộc' },
  { name: 'dq_ref', kind: 'Cookie', purpose: 'Ghi nhận đường dẫn mời bạn đã mở (có chữ ký), chỉ để xét điều kiện mời bạn bè.', need: 'Chỉ khi mở link mời' },
  { name: 'dq_dev', kind: 'Cookie', purpose: 'ID thiết bị ngẫu nhiên có chữ ký, dùng chống gian lận. Máy chủ chỉ lưu giá trị băm HMAC của ID này.', need: 'Bắt buộc' },
  { name: 'Tùy chọn âm thanh', kind: 'localStorage', purpose: 'Ghi nhớ bạn bật hay tắt âm thanh trong game. Chỉ lưu trên máy bạn.', need: 'Tùy chọn' },
] as const;

function H2({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h2>
      <span className="doc-num">{String(n).padStart(2, '0')}</span>
      {children}
    </h2>
  );
}

export default function PrivacyPage() {
  const support = supportUrl();
  return (
    <PublicShell current="privacy">
      <header className="doc-hero">
        <div>
          <p className="doc-kicker">Quyền riêng tư</p>
          <h1 className="doc-title">Thông tin xử lý dữ liệu</h1>
          <p className="doc-meta">Áp dụng cho {CAMPAIGN.name}</p>
        </div>
      </header>

      <div role="note" className="doc-draft">
        <b>BẢN NHÁP KỸ THUẬT</b> — mô tả đúng dữ liệu hệ thống game đang xử lý. Thời hạn lưu trữ và đầu mối liên hệ chờ InterData phê duyệt theo chính sách bảo vệ dữ liệu cá nhân.
      </div>

      <div className="doc-layout">
        <nav className="doc-toc" aria-label="Mục lục">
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
          <section id="du-lieu">
            <H2 n={1}>Dữ liệu chúng tôi xử lý</H2>
            <ul>
              <li><b>Tài khoản Game</b> (khi bạn đăng ký): họ và tên, email, trạng thái xác minh tài khoản, thời điểm tạo tài khoản và đăng nhập gần nhất. Mật khẩu chỉ được lưu dưới dạng băm một chiều Argon2id — không ai, kể cả quản trị viên, xem được mật khẩu gốc.</li>
              <li><b>Khi đăng nhập bằng Google</b>: mã định danh tài khoản Google, email, tên và ảnh đại diện (chỉ quyền openid, email, profile). Game không nhận mật khẩu Google và không truy cập dữ liệu khác trong tài khoản Google.</li>
              <li><b>Khi nhận voucher</b>: Game dùng email bạn đã đăng ký để gửi voucher sau khi bạn yêu cầu. Với yêu cầu cấp quà vào Portal trước đây, email Portal đã cung cấp được dùng để đối chiếu. Game không truy cập tài khoản Portal.</li>
              <li><b>Tiến trình chơi</b>: lượt chơi, minigame đã hoàn thành và trạng thái bảng đang chơi dở (lưu trên máy chủ để tự lưu tiến độ), điểm, cột mốc, quà đã nhận và yêu cầu sử dụng quà.</li>
              <li><b>Quan hệ giới thiệu</b>: ai mời ai và trạng thái hợp lệ của lượt mời.</li>
              <li><b>Tín hiệu kỹ thuật chống gian lận</b>: giá trị băm một chiều (hash) của địa chỉ IP và chuỗi nhận diện trình duyệt (User-Agent), giá trị băm HMAC của cookie thiết bị <code>dq_dev</code>. Không lưu địa chỉ IP gốc trong dữ liệu nghiệp vụ.</li>
              <li><b>Tín hiệu rủi ro</b> phát sinh từ các dữ liệu trên (ví dụ nhiều tài khoản trên cùng thiết bị) để bộ phận vận hành rà soát thủ công. Tín hiệu rủi ro không thay đổi tỷ lệ trúng thưởng.</li>
            </ul>
          </section>

          <section id="khong-thu-thap">
            <H2 n={2}>Dữ liệu không thu thập</H2>
            <ul>
              <li><b>Mật khẩu Portal InterData và mật khẩu Google</b> — game không bao giờ hỏi hay lưu các mật khẩu này.</li>
              <li>Danh bạ, vị trí, thông tin thanh toán.</li>
              <li>Dấu vân tay trình duyệt (browser fingerprint): cookie thiết bị chỉ là một ID ngẫu nhiên.</li>
            </ul>
          </section>

          <section id="muc-dich">
            <H2 n={3}>Mục đích sử dụng</H2>
            <p>
              Vận hành chương trình, xác định quyền nhận quà và lượt chơi, ngăn chặn gian lận, hỗ trợ khiếu nại và đối soát. Dữ liệu không được bán và không dùng cho mục đích khác ngoài chương trình khi chưa được InterData công bố.
            </p>
          </section>

          <section id="cookie">
            <H2 n={4}>Cookie & lưu trữ trình duyệt</H2>
            <div className="doc-scroll">
              <table className="doc-table">
                <thead>
                  <tr>
                    <th scope="col">Tên</th>
                    <th scope="col">Mục đích</th>
                    <th scope="col">Loại</th>
                  </tr>
                </thead>
                <tbody>
                  {COOKIES.map((c) => (
                    <tr key={c.name}>
                      <td>{c.name.startsWith('dq_') ? <code>{c.name}</code> : c.name}<br /><span className="pl-muted">{c.kind}</span></td>
                      <td>{c.purpose}</td>
                      <td>{c.need}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>Game không dùng cookie quảng cáo hay công cụ theo dõi của bên thứ ba.</p>
          </section>

          <section id="lien-he">
            <H2 n={5}>Liên hệ</H2>
            <p>
              Mọi yêu cầu về dữ liệu vui lòng gửi qua <a href={support} target="_blank" rel="noopener noreferrer">kênh hỗ trợ chính thức của InterData</a> (đầu mối chờ xác nhận).
            </p>
          </section>
        </article>
      </div>
    </PublicShell>
  );
}

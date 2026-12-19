import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicShell } from '@/components/campaign/PublicShell';
import { CAMPAIGN } from '@/lib/campaign/definition';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Quyền riêng tư',
  description: `Cách ${CAMPAIGN.name} sử dụng dữ liệu và cookie, cùng các lựa chọn của người chơi.`,
  alternates: { canonical: '/privacy' },
};

const TOC = [
  { id: 'du-lieu', t: 'Dữ liệu chúng tôi xử lý' },
  { id: 'khong-thu-thap', t: 'Dữ liệu không thu thập' },
  { id: 'muc-dich', t: 'Mục đích sử dụng' },
  { id: 'cookie', t: 'Cookie và lựa chọn của bạn' },
  { id: 'dich-vu', t: 'Dịch vụ hỗ trợ' },
  { id: 'lien-he', t: 'Liên hệ' },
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
  return (
    <PublicShell current="privacy">
      <header className="doc-hero">
        <div>
          <h1 className="doc-title">Chính sách quyền riêng tư</h1>
          <p className="doc-meta">Áp dụng cho {CAMPAIGN.name}</p>
        </div>
      </header>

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
              <li><b>Tài khoản Game.</b> Bạn đăng ký bằng họ tên, email và mật khẩu. Game ghi nhận thời điểm tạo tài khoản, trạng thái xác minh email và lần đăng nhập gần nhất. Mật khẩu được lưu dưới dạng băm một chiều để bảo mật.</li>
              <li><b>Xác minh email.</b> Game gửi liên kết xác nhận đến địa chỉ email bạn dùng để đăng ký. Bạn có thể dùng Gmail, Zoho, Outlook hoặc dịch vụ email khác.</li>
              <li><b>Tiến độ và phần thưởng.</b> Game lưu lượt chơi, trạng thái màn đang chơi, điểm, cột mốc và lịch sử quà để bạn có thể chơi tiếp và xem lại quà. Sau khi xác minh email, bấm <b>NHẬN QUÀ</b> để nhận voucher tại chính địa chỉ email đã đăng ký tài khoản Game.</li>
              <li><b>Lời mời bạn bè.</b> Game ghi nhận người giới thiệu và trạng thái của lời mời. Người mời có thể xem tên hiển thị đã rút gọn và trạng thái lời mời trong lịch sử giới thiệu.</li>
              <li><b>Thông tin kỹ thuật.</b> Để bảo vệ tài khoản và phát hiện gian lận, Game lưu các giá trị đã băm từ địa chỉ IP (khi có), thông tin nhận diện trình duyệt và mã ngẫu nhiên do Game cấp cho trình duyệt. Bộ phận vận hành dùng các tín hiệu này khi cần rà soát tài khoản hoặc lượt mời.</li>
            </ul>
          </section>

          <section id="khong-thu-thap">
            <H2 n={2}>Dữ liệu không thu thập</H2>
            <ul>
              <li>Mật khẩu của các tài khoản ngoài Game.</li>
              <li>Danh bạ, vị trí GPS và thông tin thanh toán của bạn.</li>
            </ul>
          </section>

          <section id="muc-dich">
            <H2 n={3}>Mục đích sử dụng</H2>
            <p>
              Chúng tôi dùng dữ liệu để vận hành tài khoản và lưu tiến độ chơi, tính lượt mời, xác định điều kiện nhận quà, gửi email xác minh hoặc đặt lại mật khẩu, gửi voucher và hỗ trợ người chơi. Dữ liệu kỹ thuật cũng giúp phát hiện gian lận và rà soát bất thường trong lượt chơi.
            </p>
            <p>
              Chúng tôi ghi nhận một số sự kiện trong Game, như bắt đầu lượt, hoàn thành màn và nhận quà, để theo dõi hoạt động của chương trình. Chúng tôi không bán dữ liệu người chơi.
            </p>
          </section>

          <section id="cookie">
            <H2 n={4}>Cookie và lựa chọn của bạn</H2>
            <p>Cookie giúp trình duyệt ghi nhớ phiên đăng nhập và bảo vệ các thao tác khi chơi. Game cũng lưu một số tùy chọn ngay trên thiết bị của bạn.</p>
            <ul>
              <li><b>Đăng nhập và bảo mật.</b> Cookie giữ bạn đăng nhập khi chuyển trang, bảo vệ các thao tác như bắt đầu lượt chơi hoặc nhận quà, và giúp phát hiện hành vi gian lận. Nếu chọn “Ghi nhớ đăng nhập”, phiên có thể duy trì tối đa 30 ngày.</li>
              <li><b>Ghi nhận lời mời.</b> Khi bạn mở đường dẫn mời hợp lệ, Game ghi nhớ liên kết đó để ghi nhận người giới thiệu nếu bạn đăng ký tài khoản mới.</li>
              <li><b>Tùy chọn trên trình duyệt.</b> Trình duyệt ghi nhớ tùy chọn âm thanh và những hướng dẫn minigame bạn đã xem.</li>
            </ul>
            <p>Game không dùng cookie cho quảng cáo. Bạn có thể chặn hoặc xóa dữ liệu của trang trong cài đặt trình duyệt. Thao tác này có thể yêu cầu bạn đăng nhập lại, làm mất thông tin lời mời chưa ghi nhận hoặc đặt lại các tùy chọn trên thiết bị.</p>
            <p>Khi đăng ký, hãy đọc chính sách này và <Link href="/rules">thể lệ chương trình</Link> trước khi xác nhận đồng ý trên biểu mẫu.</p>
          </section>

          <section id="dich-vu">
            <H2 n={5}>Dịch vụ hỗ trợ</H2>
            <ul>
              <li><b>Cloudflare Turnstile.</b> Khi chương trình bật kiểm tra chống bot, Turnstile có thể xử lý các tín hiệu kỹ thuật như địa chỉ IP và thông tin trình duyệt để xác minh thao tác. <a href="https://www.cloudflare.com/turnstile-privacy-policy/">Thông tin quyền riêng tư của Turnstile</a>.</li>
              <li><b>Dịch vụ gửi email.</b> Hệ thống gửi thư sử dụng địa chỉ nhận và nội dung thư để chuyển email của chương trình đến hộp thư của bạn.</li>
            </ul>
          </section>

          <section id="lien-he">
            <H2 n={6}>Liên hệ</H2>
            <p>
              Nếu có câu hỏi về quyền riêng tư hoặc muốn yêu cầu xem, chỉnh sửa hay xóa thông tin của mình, vui lòng liên hệ <a href="https://interdata.vn/">interdata.vn</a> hoặc <a href="tel:1900636822">1900 636 822</a>.
            </p>
          </section>
        </article>
      </div>
    </PublicShell>
  );
}

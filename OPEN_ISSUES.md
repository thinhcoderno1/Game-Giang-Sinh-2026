# OPEN ISSUES — Vấn đề chưa giải quyết

Mức độ: **BLOCKER** (không thể mở production) · **HIGH** (rủi ro lớn, cần quyết định trước mở) · **MEDIUM** (nên xử lý/chấp nhận rõ ràng).
Người quyết định: **IDT** = InterData (quản lý dự án/Marketing), **DEV** = đội Dev InterData, **LEGAL** = pháp lý, **ENG** = đội phát triển game.

## Tài khoản Game độc lập (17/12/2026)

Hệ thống đăng nhập không còn dùng Portal (email + mật khẩu, Google). Các vấn đề còn mở:

| Mã | Mức | Vấn đề | Ảnh hưởng | Giải pháp đề xuất | Quyết định |
|---|---|---|---|---|---|
| OI-A-01 | BLOCKER | **Chưa có Google OAuth Client (ID + secret) và Cloudflare Turnstile.** Từ 17/12 không còn bắt buộc SMTP. Google là cách xác minh tài khoản duy nhất khi không có SMTP. Production **tự từ chối khởi động** nếu thiếu Turnstile, hoặc thiếu cả Google lẫn SMTP. | Không có Google → người chơi không xác minh được → không mở được kho quà / dùng quà. | IDT tạo theo DEPLOYMENT_COOLIFY.md §4A, §4C. Kiểm thử thật trên staging. | IDT |
| OI-A-02 | HIGH | **Luồng Google chỉ kiểm bằng integration test** (logic tạo/liên kết tài khoản). Chưa chạy thật với Google vì chưa có Client ID. | Lỗi cấu hình (redirect URI, màn hình đồng ý) chỉ lộ khi chạy thật. | Kiểm thử trên staging: đăng ký mới bằng Google, đăng nhập lại, liên kết với tài khoản email có sẵn, hủy giữa chừng. | ENG |
| OI-A-03 | MEDIUM | **Form đăng ký báo "Email này đã được đăng ký"** (yêu cầu nghiệp vụ). Điều này cho phép dò email đã tham gia. Quên mật khẩu thì KHÔNG tiết lộ. | Kẻ xấu có thể dò danh sách email (bị giới hạn bởi Turnstile + rate limit 30 lần/10 phút/IP). | Chấp nhận (trải nghiệm tốt hơn) hoặc đổi sang thông báo chung "đã gửi email" — cần IDT quyết định. | IDT |
| OI-A-04 | MEDIUM | **Bộ đếm đăng nhập sai (bật CAPTCHA sau 3 lần) và rate limit lưu trong bộ nhớ** — chỉ đúng khi chạy 1 instance (giống OI-10). | Scale ngang sẽ nới lỏng giới hạn. | Giữ 1 instance hoặc bổ sung Redis. | ENG |
| OI-A-05 | HIGH | **Loại quà nào "cấp trực tiếp vào tài khoản Portal"** đang đặt là: Tặng gói miễn phí, Tặng SSD, Tặng ngày sử dụng (`lib/rewards/portal.ts`). Voucher giảm giá giữ cơ chế cũ (mã do operator nhập). | Nếu sai, người chơi bị hỏi email Portal không cần thiết hoặc ngược lại. | IDT xác nhận danh sách. | IDT |
| OI-A-06 | MEDIUM | **Đối chiếu tài khoản Portal là thủ công**: game chỉ lưu email Portal người chơi nhập; admin bấm "Đã xác minh TK Portal" → "Đã cấp"/"Từ chối". Game không bao giờ hiển thị "đã xác thực Portal" khi admin chưa xác minh. | Cần người trực hàng đợi. | Phân công người xử lý + SLA (gộp với OI-04). | IDT |
| OI-A-07 | MEDIUM | **Tài khoản cũ đăng nhập bằng mock Portal** (chỉ có trên máy dev) không có email/mật khẩu. Production chưa từng có dữ liệu nên không cần chuyển đổi. | Không ảnh hưởng production. | Không cần làm gì. | — |
| OI-A-08 | LOW | **Không có bảng xếp hạng** trong game hiện tại (yêu cầu nhắc tới "leaderboard"). Không tạo mới vì ngoài phạm vi. | — | Nếu cần, làm thành hạng mục riêng. | IDT |
| OI-A-10 | HIGH | **Chơi không cần xác thực email (quyết định 17/12/2026).** Ai cũng tạo được nhiều tài khoản bằng email bất kỳ để chơi. Phần thưởng vẫn được bảo vệ, vì muốn mở kho quà, dùng quà hoặc được tính lượt mời thì phải xác minh bằng Google (1 Google ↔ 1 tài khoản). Tài khoản Google vẫn tạo hàng loạt được, nhưng tốn công hơn nhiều. | Có thể có nhiều tài khoản rác chỉ để chơi. Số liệu "tài khoản đã tạo" sẽ cao hơn số người thật. | Theo dõi số liệu "Đã xác minh" thay vì "Tài khoản đã tạo"; admin rà soát tín hiệu thiết bị dùng chung. | IDT |
| OI-A-11 | MEDIUM | **Quên mật khẩu (khi chưa có SMTP) xử lý thủ công**: khách liên hệ hỗ trợ → nhân sự xác minh chủ tài khoản ngoài hệ thống → tạo link trong admin. | Cần quy trình xác minh danh tính khi hỗ trợ (tránh trao link cho người giả mạo). | IDT ban hành quy trình hỗ trợ (vd. khách gửi từ chính email đăng ký). Khi có SMTP: đặt `EMAIL_TRANSPORT=smtp` là tự động trở lại. | IDT |
| OI-A-09 | MEDIUM | **Thư gửi từ SMTP có thể vào Spam** nếu domain gửi chưa có SPF/DKIM/DMARC. | Người chơi không nhận được email xác thực. | Cấu hình DNS theo DEPLOYMENT_COOLIFY.md §4 (cần phê duyệt sửa DNS). | IDT/DEV |

**Đã giải quyết bởi hệ thống tài khoản riêng:** OI-01 (Portal auth — không còn cần), OI-19 (referral dùng ngày tạo tài khoản Game), OI-V2-06 (xác minh email do game tự làm), OI-V2-12 (nút đăng ký trên landing trỏ tới `/dang-ky`; `PORTAL_REGISTER_URL` chỉ còn dùng ở bước nhận quà Portal — vẫn cần URL thật).

## Quà v3 (17/12/2026)
- **OI-R-01 — Tỷ lệ trúng kho quà cuối là ĐỀ XUẤT**, người quản lý chưa cho con số:
  - Cloud Platinum FREE 0,1%; VPS AMD, VPS Platinum, VPS Gold FREE mỗi loại 0,2%;
  - VPS giảm 88% 0,5%; VPS giảm 70% + 1 tháng 2%; Cloud giảm 60% + 1 tháng 2%;
  - 4 voucher giảm 50% mỗi loại 23,7%.

  Cần InterData duyệt trước khi mở. Đổi tỷ lệ = sửa `FINAL_REWARDS.weightBp` + tăng `CONFIG_VERSION`.
- **OI-R-02 — Ẩn số lượng quà** theo yêu cầu người quản lý. Pháp chế cần xác nhận nghĩa vụ công bố cơ cấu và số lượng giải khi đăng ký/thông báo chương trình khuyến mại. Thể lệ nộp cơ quan quản lý có thể khác nội dung hiển thị trong game.
- **OI-R-03 — Phải nạp mã trước khi mở chương trình** (Admin → Mã voucher):
  - 8 mã chung: 4 quà mốc + 4 voucher giảm 50%;
  - mã riêng: ≥2 mã VPS giảm 88%, ≥5 mã VPS giảm 70%, ≥5 mã Cloud giảm 60%.

  Chưa có mã thì khách thấy "InterData đang chuẩn bị mã". Mã do hệ thống billing/Portal InterData tạo; game không tự sinh mã.
- **OI-R-04 — Đối soát dùng mã:** game không biết mã đã được dùng trên Portal hay chưa. Mã chung có thể bị chia sẻ (đã chấp nhận theo quyết định). Giới hạn "1 lần/khách" của mã chung, nếu cần, phải cấu hình bên billing.

## Thời gian chương trình (17/12/2026)
- **OI-T-01 — Mốc bắt đầu đổi so với đặc tả** (18/12 → 17/12) theo yêu cầu trực tiếp của người quản lý ngày 17/12/2026: "cho phép chơi ngay, chỉ hiển thị ngày kết thúc là hết ngày 25/12".
  - Thể lệ chính thức, thông báo khuyến mại và tài liệu marketing cần cập nhật theo.
  - Thực tế cổng mở khi Admin kích hoạt chiến dịch.

## Mỗi màn 1 minigame (17/12/2026)
- **OI-D-04 — Thời gian 18–33 phút/lượt là ước tính**, cần playtest. Màn 8 (Nối mạch trong bóng tối 8×8) có thể chiếm phần lớn thời gian.
- **OI-D-05 — Bật đèn chỉ còn 1 màn, Futoshiki không còn dùng** (theo bảng 8 màn đã duyệt). Đổi được nếu muốn đa dạng hơn.
- **OI-REF-01 — Referral cần xong 3 màn đầu** (đề xuất của agent, người quản lý cho "tiến hành"). Muốn quay về "xong màn 1" thì đổi `REFERRAL.qualifyingLevels = 1`.
- **OI-RUN-01 — Lượt chơi tạo trước thay đổi** (nếu có khách thật đã chơi trên Coolify): điểm chỉ tính minigame 1 mỗi màn → khách có thể thấy điểm giảm so với trước (ví dụ xong 2 minigame màn 1 cũ = 20 điểm → nay 30 điểm nếu minigame 1 xong, 0 nếu chưa). Quà mốc đã nhận vẫn giữ.

## Độ khó v4 (17/12/2026)
- **OI-D-01 — Tổng thời gian ước tính 39–64 phút/lượt**, sát dưới mục tiêu 40–70 phút. Cần playtest với người chơi thật; nếu quá nhanh thì tăng nhẹ màn 7–8, không làm khó màn 1–6.
- **OI-D-02 — Màn cuối nhẹ hơn trước** (bỏ ảnh 12×12, sắp xếp tải 6×6) để tổng thời gian hợp lý. Chờ phản hồi playtest.
- **OI-D-03 — Đèn 3×3 bấm 1–2 lần có ít đề khác nhau** (9 và 36 đề), nên hai người có thể gặp cùng đề. Chấp nhận được vì đây là bài làm quen 1–2 chạm. Các minigame khác có rất nhiều đề.

## V2.0 — vấn đề mới (16/12/2026)

| Mã | Mức | Vấn đề | Ảnh hưởng | Giải pháp đề xuất | Quyết định |
|---|---|---|---|---|---|
| OI-V2-01 | HIGH | **Không có file đặc tả V2 trong repo** — V2 được làm theo nội dung yêu cầu gửi trong phiên. Các mục V2 không nêu (bảng 50 suất, tỷ lệ, điều kiện quà, ngày chương trình, thời hạn đổi quà) giữ nguyên giá trị V1. | Có thể lệch với tài liệu V2 gốc nếu tài liệu đó có chi tiết khác. | Người quản lý gửi file V2 (nếu có) để đối chiếu; xác nhận các giá trị giữ từ V1. | IDT |
| OI-V2-02 | HIGH | **Độ khó & thời lượng 40–70 phút/lượt chưa playtest.** Tham số 24 minigame là giả thuyết; generator đo được thời gian sinh (p95 < 40 ms) nhưng chưa đo thời gian giải của người thật. Thời gian mục tiêu từng màn trong định nghĩa là ước lượng. | Có thể quá dễ/khó; 2 màn cuối cần thật sự thử thách tư duy. | Playtest ≥ 5 người (phổ thông + IT) dùng `/dev` → "Nhảy tới minigame"; chỉnh `params` trong `definition.ts` + tăng `DIFFICULTY_VERSION`. | IDT/ENG |
| OI-V2-03 | MEDIUM | **Puzzle grid (futoshiki) có lời giải duy nhất nhưng chưa đảm bảo "giải được hoàn toàn bằng suy luận"** (có thể cần thử–sai ở 6×6 rất ít gợi ý). L8.2 đã nới gợi ý (givenRatio 0,06→0,08; relationRatio 0,32→0,40) vì 0,06 không đạt được với lời giải duy nhất. | Người chơi có thể thấy phải đoán. | Nếu playtest thấy khó chịu: thêm bộ kiểm tra "giải được bằng suy luận thuần" vào generator. | ENG |
| OI-V2-04 | MEDIUM | **Design token theo trang Canh Me (interdata.vn/canhme, đo 16/12/2026) + :root interdata.vn + tài sản nội bộ** (theo yêu cầu người quản lý)., chưa có brand book chính thức. 8 giá trị là SUY DIỄN (BRAND_TOKENS.md §2.4). Logo trắng và DATO lấy từ thư mục dự án khác trên máy (InterData_FlashSale_1212, InterData_Mascot). | Có thể lệch guideline. | Brand/Marketing xác nhận BRAND_TOKENS.md và quyền dùng file. | IDT |
| OI-V2-05 | MEDIUM | **Nhạc nền tổng hợp bằng Web Audio từ giai điệu public domain** (Jingle Bells 1857, Deck the Halls, We Wish You a Merry Christmas) + 1 giai điệu tự sáng tác; giai điệu được nhập theo trí nhớ, **chưa ai nghe thử**. | Có thể sai nốt/âm lượng chưa cân. | Nghe thử trên trình duyệt; nếu muốn chất lượng phòng thu → mua bản nhạc instrumental có giấy phép rõ ràng. | IDT |
| OI-V2-06 | HIGH | **Xác minh email/SĐT phụ thuộc claim của Portal** (`email_verified`, `phone_number_verified`). Mặc định bắt buộc email đã xác minh; SĐT chỉ bắt buộc khi đặt `REQUIRE_PHONE_VERIFIED=true`. | Nếu Portal không trả claim → mọi người bị coi là chưa xác minh email. | DEV Portal xác nhận tên claim (PORTAL_INTEGRATION.md); cấu hình `PORTAL_CLAIM_EMAIL_VERIFIED`/`PORTAL_CLAIM_PHONE_VERIFIED`. | DEV |
| OI-V2-07 | MEDIUM | **CAPTCHA**: adapter có 3 chế độ (none / mock-dev / Cloudflare Turnstile). Turnstile cần site key + secret do InterData đăng ký và mở CSP tới `challenges.cloudflare.com` — **chưa bật**. Mặc định `none` (không có CAPTCHA). | Lớp CAPTCHA chưa hoạt động ở production. | Quyết định nhà cung cấp & đăng ký key; ENG bật widget + CSP. | IDT/ENG |
| OI-V2-08 | MEDIUM | **Định danh thiết bị** dùng cookie ngẫu nhiên có ký (không fingerprint trình duyệt) — xóa cookie / ẩn danh sẽ có ID mới. | Phát hiện nhiều tài khoản/thiết bị chỉ ở mức tín hiệu, không tuyệt đối. | Chấp nhận (không thu thập fingerprint để bảo vệ quyền riêng tư) hoặc duyệt thêm biện pháp. | IDT |
| OI-V2-09 | MEDIUM | **Thể lệ công khai** vẫn nêu cơ cấu quà (loại + số suất) dạng văn bản vì là tài liệu thể lệ; landing KHÔNG hiển thị bảng quà/tồn kho/xác suất. | Cân bằng giữa "không hiện bảng quà trước đăng nhập" và nghĩa vụ công bố thể lệ khuyến mại. | LEGAL xác nhận mức công bố trong thể lệ. | IDT/LEGAL |
| OI-V2-10 | MEDIUM | **Phiên đăng xuất được giữ (hết hạn) thay vì xóa** để đối soát thiết bị chống gian lận. | Bảng `sessions` tăng dần. | Thêm job dọn phiên hết hạn > 90 ngày sau chương trình; ghi vào chính sách dữ liệu. | ENG |
| OI-V2-11 | MEDIUM | **Tài khoản bị REVIEW**: vẫn chơi được, quà mốc ở trạng thái "Đang xác minh", kho quà cuối chưa mở cho tới khi admin "Xác minh hợp lệ". | Cần người trực hàng đợi rà soát trong thời gian chương trình. | Phân công người xử lý + SLA. | IDT |
| OI-V2-12 | MEDIUM | **Chưa có link đăng ký Portal chính thức** (`PORTAL_REGISTER_URL`). Nút "Đăng ký tài khoản" trên landing tạm trỏ tới `/rules#dang-ky`. | Người mới chưa có đường đăng ký trực tiếp. | DEV/IDT cung cấp URL đăng ký Portal; đặt biến môi trường. | IDT/DEV |
| OI-V2-13 | MEDIUM | **Trang Quyền riêng tư còn là bản nháp**: chưa có đầu mối nhận yêu cầu dữ liệu cá nhân và thời hạn lưu trữ. | Chưa đủ điều kiện công bố. | LEGAL cung cấp đầu mối + thời hạn lưu; ENG cập nhật `app/privacy/page.tsx`. | IDT/LEGAL |
| OI-V2-14 | LOW | **CAPTCHA có điều kiện kích hoạt khi giải liên tục quá nhanh** (tín hiệu FAST_SOLVE, nhóm gameplay tối đa 30 điểm = đúng ngưỡng CAPTCHA). Chỉ hỏi xác minh, không loại người chơi, không đổi tỷ lệ quà; tiếp tục minigame đang dở không bị hỏi, chỉ hỏi khi nộp bài/bắt đầu minigame mới/mở kho quà. Ngưỡng "quá nhanh" (`fastSolveFloorMs`) là ước lượng. | Người chơi rất giỏi có thể bị hỏi CAPTCHA 1 lần / 6 giờ. | Xem lại ngưỡng sau playtest (OI-V2-02). | ENG |
| OI-V2-15 | LOW | **Migration V2 thay thế migration khởi tạo V1** (`20261216092346_v2_init`) vì V1 chưa từng triển khai ở môi trường nào ngoài máy dev. DB dev/test/load đã tạo lại theo V2. | Nếu ở đâu đó đã có DB V1 thì phải tạo lại (không nâng cấp tại chỗ). | Không cần làm gì nếu chưa có staging/production; từ nay mọi thay đổi schema bằng migration mới. | ENG |

## V1 — trạng thái sau V2
- OI-02 (thiếu logo/DATO): **Đã có file** từ website + thư mục thương hiệu nội bộ — xem OI-V2-04.
- OI-05, OI-07 (người đến muộn / điểm danh dùng chung): **Không còn áp dụng** — V2 bỏ điểm danh, chơi hết trong một ngày.
- OI-06 (mốc theo lượt/tài khoản): **Đã chốt theo V2: 1 lần / tài khoản.**
- OI-11 → thay bằng OI-V2-02. OI-13 → thay bằng OI-V2-07. OI-16 → thay bằng OI-V2-04.
- Các mục còn lại (OI-01 Portal, 03 lịch, 04 billing, 08 điều kiện quà, 09 pháp lý, 10 rate limit 1 instance, 12 bot, 14 Docker, 15 TRUST_PROXY, 17–24) **vẫn mở**.

## V1 — danh sách gốc
| Mã | Mức | Vấn đề | Ảnh hưởng | Giải pháp đề xuất | Quyết định |
|---|---|---|---|---|---|
| OI-01 | BLOCKER | **Portal auth chưa có contract kỹ thuật** (không rõ OIDC/SSO/API). | Không xác minh được người chơi thật → không thể mở chương trình. Hiện chỉ chạy mock. | DEV cung cấp thông tin theo `PORTAL_INTEGRATION.md`. Nếu Portal hỗ trợ OIDC: adapter đã sẵn, cần cấu hình + kiểm thử. | DEV |
| OI-02 | BLOCKER (release) | **Thiếu file logo InterData và mascot DATO chính thức** (không có thư mục `assets`). | UI đang hiển thị placeholder có nhãn; production tự từ chối khởi động khi thiếu file. | IDT gửi file theo `public/assets/README.md`. | IDT |
| OI-03 | BLOCKER (lịch) | **Thời gian cực sát**: tài liệu 16/12, dự kiến mở 18/12 00:00. Portal, duyệt thể lệ, playtest, staging, load test trên máy chủ thật chưa thể hoàn tất. | Mở đúng ngày có rủi ro cao về quà/ngân sách/uy tín. | **Khuyến nghị hoãn ngày mở** hoặc mở muộn khi đạt Go/No-Go. Nếu dời ngày: chỉ sửa ngày trong `lib/campaign/definition.ts` (8 ngày liên tiếp) + `CONFIG_VERSION`, trước khi công bố. | IDT |
| OI-04 | HIGH | **Billing/coupon API chưa có** → đổi quà qua **hàng đợi thủ công** trong admin. | Cần nhân sự xử lý, SLA; mã voucher thật do operator nhập; trạng thái "Đã dùng" chỉ khi operator xác nhận. | Xác nhận quy trình thủ công + người phụ trách, hoặc cung cấp billing API (§7.3). | IDT/DEV |
| OI-05 | HIGH | **Người bắt đầu từ 22/12 không thể đạt 210 điểm** (8 màn = 160 + cần ≥ 5 ngày điểm danh, không điểm danh bù). | Người đến muộn không thể nhận quà cuối. UI đã cảnh báo rõ, không hứa hẹn. | Chấp nhận luật hiện tại (mặc định đặc tả) hoặc duyệt cơ chế bù điểm/đổi ngưỡng **trước khi công bố**. | IDT |
| OI-06 | HIGH | **Quà mốc phát theo lượt hay theo tài khoản** (§2.2). Đang theo lượt: lượt bổ sung bắt đầu với điểm điểm danh chung nên nhận lại ngay quà mốc 30/90… | Ngân sách quà mốc tăng theo số lượt referral. | Cấu hình `MILESTONE_SCOPE` trong `lib/campaign/definition.ts` ('RUN' / 'ACCOUNT'). Chốt trước khi mở, không đổi giữa sự kiện. | IDT |
| OI-07 | MEDIUM | **Chỉ 1 lượt mở cùng lúc** (§2.3): nếu lượt 1 đã xong 8 màn nhưng không đủ 210 điểm, các lượt bổ sung bị chờ — và cũng không thể đạt 210 vì điểm danh dùng chung. | Hệ quả logic của luật; lượt referral có thể vô dụng với người chơi muộn. | Truyền thông rõ trong thể lệ/FAQ. | IDT |
| OI-08 | HIGH | **Điều kiện sử dụng quà chưa duyệt**: SKU, chu kỳ, mua mới/gia hạn, thời hạn SSD, SKU gói FREE, chi phí sau khi hết quyền lợi. | Thể lệ chưa thể công bố; text điều kiện hiện ghi "đang chờ InterData xác nhận". | IDT/Sales chốt bảng điều kiện; cập nhật `conditions` trong definition + tăng `CONFIG_VERSION`. | IDT |
| OI-09 | BLOCKER | **Pháp lý khuyến mại**: cơ chế quà ngẫu nhiên, mức giảm 60/68/70/88%, quy tắc chuyển trọng số khi hết suất, thủ tục đăng ký/thông báo khuyến mại. | Rủi ro pháp lý nếu chưa kiểm tra. | LEGAL xác nhận trước khi mở. Chiến dịch giữ DRAFT đến khi có phê duyệt. | LEGAL |
| OI-10 | MEDIUM | **Rate limit lưu trong bộ nhớ** — chỉ chính xác khi chạy **1 instance**. | Scale ngang nhiều container sẽ nới lỏng giới hạn. | Giữ 1 instance (đủ cho tải dự kiến sau load test) hoặc bổ sung Redis cho rate limit. | ENG |
| OI-11 | HIGH | **Độ khó mới đo bằng solver**, chưa playtest với người thật. Mục tiêu 5–10% hoàn thành chưa được kiểm chứng. | Có thể quá dễ/quá khó. | Playtest với người chơi phổ thông + IT; chỉnh `lib/game/levels.ts`, tăng `DIFFICULTY_VERSION`; chốt trước khi mở. Không chỉnh theo tồn kho. | IDT/ENG |
| OI-12 | MEDIUM | **Bot có thể giải puzzle**: luật game công khai, lời giải suy luận được. | Không thể chống bot tuyệt đối. | Lớp bảo vệ thực tế: xác thực Portal, server kiểm tra nghiệm, giới hạn quà/tồn kho, rate limit, review referral, audit. Không tuyên bố chống bot tuyệt đối. | — |
| OI-13 | MEDIUM | **CAPTCHA** mới là adapter, chưa chọn nhà cung cấp. | Chưa có thử thách CAPTCHA khi tín hiệu rủi ro cao. | Chọn nhà cung cấp tự host được hoặc được duyệt về dữ liệu (Turnstile/hCaptcha…) nếu cần. | IDT/ENG |
| OI-14 | HIGH | **Docker image chưa được build** (máy dev không có Docker). | Dockerfile/compose chưa được kiểm chứng thực tế. | Build lần đầu trên staging Coolify hoặc máy có Docker; ghi kết quả vào TEST_REPORT.md. | ENG |
| OI-15 | MEDIUM | **Tín hiệu IP** chỉ có khi `TRUST_PROXY=true` sau Traefik/Coolify. | Thiếu → rate limit theo IP và tín hiệu gian lận theo IP không hoạt động (giới hạn theo tài khoản vẫn hoạt động). | Đặt `TRUST_PROXY=true` khi deploy sau proxy tin cậy. | ENG |
| OI-16 | MEDIUM | **Palette màu là concept** theo đặc tả, chưa theo brand guideline InterData. | Có thể lệch nhận diện thương hiệu. | IDT gửi brand guideline; chỉnh token trong `app/globals.css`. | IDT |
| OI-17 | HIGH | **Mã voucher thật chưa được phát**: game không tự tạo coupon. | Người chơi chỉ thấy mã khi operator nhập sau xử lý thủ công. | Thuộc OI-04. | IDT/DEV |
| OI-18 | MEDIUM | **Chính sách dữ liệu**: thời hạn lưu, quyền truy cập, nội dung trang `/privacy`, quy trình khiếu nại/review gian lận chưa duyệt. | Chưa công bố chính thức được. | IDT/LEGAL duyệt. | IDT/LEGAL |
| OI-19 | HIGH | **Referral cần `createdAt` đáng tin cậy từ Portal.** Thiếu → referral chuyển REVIEW (duyệt tay), không tự đủ điều kiện. | Viral loop phụ thuộc Portal. Nếu Portal không giữ được tham số qua luồng đăng ký, người được mời phải quay lại link sau khi đăng ký (cookie vẫn giữ trên domain game). | DEV xác nhận khả năng ở PORTAL_INTEGRATION.md mục 3. | DEV |
| OI-20 | MEDIUM | **Quà Common "không giới hạn suất"** nhưng chi phí thực tế phụ thuộc tỷ lệ đổi quà (§4.3, §4.6). | Ngân sách không có trần cứng cho nhóm Common. | IDT duyệt ngân sách/điều kiện đổi quà. Game không đặt quota ẩn. | IDT |
| OI-21 | MEDIUM | **Load test** mới chạy trên máy dev, chưa trên máy chủ thật. Kết quả local (TEST_REPORT §4): đúng nghiệp vụ dưới tải (không vượt tồn kho/trùng quà), thông lượng ~100–280 req/s/1 tiến trình; 500 yêu cầu dồn cùng lúc chờ 2–5 giây. | Không cam kết năng lực chịu tải. | Load test lại trên staging cùng cấu hình production (mục tiêu §11: 500 người đồng thời, 50 claim đồng thời). | ENG |
| OI-22 | MEDIUM | **Dashboard chạy ~10 truy vấn/lần** (gồm đối soát referral). Dưới burst 500 yêu cầu cùng giây, p95 2–5 s trên máy dev. | Giờ cao điểm 25/12 có thể chậm nếu tải dồn. | Đo trên staging trước; nếu cần: cache campaign/đồng hồ trong tiến trình, gỡ đối soát referral khỏi đường đọc, tăng tài nguyên. Không cache dữ liệu cá nhân giữa người dùng. | ENG |
| OI-23 | MEDIUM | **Giao diện admin chưa có E2E trên trình duyệt** (service + phân quyền đã có integration test). | Lỗi giao diện admin có thể chưa phát hiện. | Rà soát thủ công trên staging; bổ sung E2E admin. | ENG |
| OI-24 | MEDIUM | **E2E mới chạy trên Chromium** (giả lập viewport 360/390/desktop). | Chưa xác nhận Safari iOS / Firefox / thiết bị thật. | Kiểm trên iPhone/Android thật ở staging. | ENG/IDT |

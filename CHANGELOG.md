# CHANGELOG

## 2026-12-19 — Favicon InterData
- Thay `app/icon.svg` bằng `app/icon.png` (biểu tượng InterData, file do người quản lý cung cấp, 256×256) + `app/apple-icon.png` cho iOS. `proxy.ts` bỏ qua 2 đường dẫn mới thay cho `icon.svg`.

## 2026-12-17 — Mỗi màn 1 minigame (8 thử thách/lượt)
- Quyết định người quản lý: 24 minigame quá lâu → **8 màn × 1 minigame**. **+30 điểm/màn**, tối đa 240 → mốc 30/90/150/180/240 và quà **giữ nguyên** (đạt sau màn 1/3/5/6/8).
- Màn: 1 Sudoku mini 3×3 · 2 Bật đèn · 3 Nối mạch 4×4 · 4 Tô ô hình 6×6 · 5 Sudoku 0/1 6×6 · 6 Nối mạch 6×6 · 7 Tô ô hình 8×8 · 8 Nối mạch trong bóng tối 8×8 (giữ thông số độ khó v4). Ước 18–33 phút/lượt.
- **Referral hợp lệ: xong 3 màn đầu** trong một lượt (trước: xong màn 1 = 3 minigame), `REFERRAL.qualifyingLevels`.
- Migration `20261217180000_one_game_per_level`: nới CHECK `point_events_points_valid` cho phép +30 (giữ +10 cũ). Không xóa dữ liệu.
- Lượt tạo trước thay đổi: chỉ minigame 1 của mỗi màn được tính (`inCurrentLayout`, `CURRENT_CHALLENGE_KEY`) → không cộng điểm thừa / mở kho quà sớm; minigame đang chơi dở khác loại được chơi/chấm theo puzzle đã phát (`effectiveDef`). CONFIG_VERSION giữ `2026.12.17-v3` (quà/tỷ lệ không đổi).
- Giao diện, thể lệ, hướng dẫn, trang mời bạn: đổi "24 minigame" → "8 màn". Test cập nhật + thêm test lượt cũ.

## 2026-12-17 — Tự tạo admin OWNER đầu tiên khi deploy
- `docker-migrate.sh`: nếu có `ADMIN_BOOTSTRAP_USERNAME` + `ADMIN_PASSWORD` → `admin:create --role OWNER --skip-existing` (đã có thì bỏ qua, không đổi mật khẩu; không có mật khẩu thì không tự sinh để tránh lộ trong log). `compose.coolify.yaml` truyền 2 biến này cho service migrate.

## 2026-12-17 — Gửi email qua Maileroo SMTP
- Thêm lệnh `pnpm email:test --to <email> [--env <file>]` (scripts/email-test.ts): kiểm tra đăng nhập SMTP và gửi 1 thư thử, không in mật khẩu.
- Bản chạy thật local (.env.production.local) bật `EMAIL_TRANSPORT=smtp` qua Maileroo (smtp.maileroo.com:587, người gửi christmasdeals@interdeals.vn). Thư thử đã tới nơi nhưng vào Spam — người quản lý chấp nhận; cải thiện bằng SPF/DKIM/DMARC cho interdeals.vn khi cần.
- Giữ nguyên cơ chế xác minh (Google hoặc link email) cho kho quà / dùng quà / referral.

## 2026-12-17 — Quà v3: quà mốc + kho quà cuối mới, mã chung/mã riêng, ẩn số lượng
- **Quà mốc** (1 lần/tài khoản):
  - 30 điểm: Voucher VPS giảm 20%.
  - 90 điểm: Voucher VPS +3 tháng sử dụng (cộng cho dịch vụ hiện có).
  - 150 điểm: Voucher VPS giảm 35%.
  - 180 điểm: Voucher VPS giảm 45%.

  Tất cả áp dụng cho VPS phổ thông, chu kỳ từ 1 năm.
- **Kho quà cuối (240 điểm):**
  - Quà giới hạn (19 suất): Cloud Platinum FREE ×1, VPS AMD FREE ×2, VPS Platinum FREE ×2, VPS Gold FREE ×2, VPS giảm 88% ×2, VPS giảm 70% + 1 tháng ×5, Cloud giảm 60% + 1 tháng ×5.
  - 4 voucher "giảm 50% + 3 tháng / + 10GB SSD" (VPS và Cloud), không giới hạn, tỷ lệ trúng cao.
  - Bỏ các quà cũ: Cloud AMD, VPS Vibe Coding, Cloud 70%, VPS 68%, các quà SSD/ngày sử dụng riêng lẻ.
- **Tỷ lệ trúng (đề xuất, chờ duyệt — OI-R-01):** quà giới hạn tổng 5,2%; 4 voucher 50% mỗi loại 23,7%.
- **Không hiển thị số lượng** cho người chơi: bảng quà trong kho báu và trang Thể lệ chỉ ghi "Số lượng có hạn" / "Không giới hạn" / "Đã hết". API không trả số lượng hay tồn kho.
- **Mã voucher:**
  - Giảm ≤50%: **mã chung** cho mỗi quà.
  - Giảm ≥60%: **mỗi lượt trúng một mã riêng**, lấy từ kho mã do Admin nạp. DB bảo đảm một mã không thuộc hai người. Hết mã thì quà vẫn trao, nạp thêm sẽ tự gán bù theo thứ tự trúng.
  - Mã chỉ hiện cho chủ quà **đã xác minh tài khoản**. Không ghi giá trị mã vào audit.
- Landing "Giải thưởng nổi bật" gồm 4 thẻ: Cloud Platinum / VPS AMD / VPS Platinum "2 vCPU - 2GB RAM - 30GB SSD FREE" và "Voucher -88% / 70% / 60%". Bỏ "3 tháng" ở phần này. Trên điện thoại, chữ chỉ xuống dòng giữa các cụm.
- Bảng điểm lượt (bản đồ): tên quà mốc hiện đầy đủ, không còn bị cắt "…". Phần giá trị (giảm 20%, +3 tháng…) tô vàng; dòng trạng thái nằm dưới tên quà. Mốc 240 ghi "Mở kho quà cuối — Cơ hội trúng VPS / Cloud FREE, voucher giảm đến 88%".
- Dưới mốc 240 (bảng điểm lượt, chỉ sau đăng nhập) có checklist "Cơ hội trúng 1 trong các phần quà dưới đây" liệt kê đủ 11 quà cuối, **không có số lượng**.
- Cột bên phải của bản đồ rộng 350→420px để mỗi quà nằm trên 1 dòng (máy tính/tablet). Điện thoại: chữ checklist nhỏ hơn. Sửa thanh đầu trang tràn 2–6px ở màn 390px.
- Trang Admin mới **"Mã voucher"**: đặt/thay mã chung, nạp mã riêng, xem số mã đã nạp/đã gán/còn trống và số người đang chờ mã.
- Quà dùng mã không còn qua hàng đợi "Gửi yêu cầu nhận quà": khách nhập mã khi đặt hàng. Dịch vụ FREE vẫn qua hàng đợi kèm email Portal.
- Migration `20261217160000_reward_codes_v3` (chỉ thêm cột/bảng). `CONFIG_VERSION` = `2026.12.17-v3`.
- Sửa lỗi công cụ dev:
  - đặt tồn kho dev giờ lọc theo phiên bản cấu hình;
  - forcedClaim dùng phiên đăng nhập hiện tại, nên CAPTCHA vẫn áp dụng.

## 2026-12-17 — Mở chơi ngay, chỉ hiển thị ngày kết thúc (quyết định người quản lý)
- `CAMPAIGN.startAt` đổi từ 00:00 18/12 sang 00:00 17/12/2026 (GMT+7). Người chơi vào được ngay khi Admin phê duyệt và kích hoạt chiến dịch. Ngày kết thúc giữ nguyên: hết 25/12/2026.
- Landing hiển thị "Đến hết 25/12/2026" kèm đếm ngược "Kết thúc sau". Thể lệ ghi "diễn ra đến hết ngày 25/12/2026".
- Migration dữ liệu `20261217140000_open_campaign_now`: dời `start_at` của chiến dịch đang dùng mốc cũ. Không xóa dữ liệu.
- Test DATE-02 cập nhật theo mốc mới (trước 17/12 → chưa mở).

## 2026-12-17 — Chạy thử "như thật" trên máy local
- Dải "Môi trường DEVELOPMENT…" chỉ hiện khi đang bật giả lập (đăng nhập nhanh, công cụ dev, hộp thư giả, CAPTCHA giả) hoặc ở staging (`showEnvBanner()`).
- `.env.production.local` (không lên Git/Docker): database sạch `dato_real`, tắt mọi giả lập; chạy bằng `pnpm build && pnpm start`.
- Sửa: khi chương trình chưa mở, bản đồ báo "Hành trình sắp bắt đầu" thay vì "Bạn đã dùng hết lượt chơi".

## 2026-12-17 — Độ khó v4 (dễ hơn nhiều) + hướng dẫn "Cách chơi" dễ hiểu
- **Thang độ khó mới:** màn 1–3 rất dễ (hiển thị **Dễ**), màn 4–6 dễ (hiển thị **Trung bình**), màn 7–8 khó/rất khó (hiển thị **Thử thách**). Xong 6 màn đầu = 180 điểm = đủ 4 mốc, tới **Giảm 60%**.
- Màn 1 mở đầu bằng Sudoku mini 3×3, rồi đèn 1 chạm, rồi nối mạch 4×4 có 50% đoạn dây khóa sẵn đúng hướng (biểu tượng ổ khóa).
- Nối mạch: `lockedPipeRatio` (gợi ý khóa sẵn) giảm dần 50% → 15% qua màn 1–6; màn 7–8 không có.
- Màn 7–8 giữ độ khó cao (mạch 7×7, mạch trong bóng tối 8×8, sắp xếp tải 5×5, đồng bộ 3 trạng thái).
- **Hướng dẫn "Cách chơi"** cho từng loại minigame (`components/game/HowTo.tsx`): Mục tiêu (1 câu) → các bước đánh số → Mẹo bắt đầu.
  - Tự mở lần đầu gặp mỗi loại; mở lại bằng nút "Cách chơi"; dòng "Mục tiêu" luôn hiện trên bảng.
  - Thao tác bàn phím chuyển vào mục phụ "Thao tác nâng cao".
  - Giới thiệu đầu game liệt kê 4 loại minigame và nói rõ: xong 6 màn đầu là mở quà Giảm 60%.
- Landing: bỏ dòng ghi chú dưới nút đăng ký và câu về mật khẩu Portal ở chân trang.
- `DIFFICULTY_VERSION` = `difficulty-v4`. Puzzle đã phát giữ nguyên; lượt mới dùng thông số mới.

## 2026-12-17 — Bỏ bước xác thực email; không cần SMTP
- **Đăng ký xong vào chơi ngay.** Không gửi email khi đăng ký. Chơi, tích điểm, đạt mốc đều không cần xác minh.
- **Xác minh tài khoản bằng Google (1 lần)** chỉ cần khi:
  - mở kho quà cuối;
  - gửi yêu cầu dùng quà;
  - để lượt mời được tính.

  Mỗi tài khoản Google chỉ xác minh được một tài khoản Game. Đăng ký bằng Google thì đã xác minh sẵn. Máy chủ kiểm tra ở API, không chỉ ẩn nút.
- **Lượt mời:** lượt mời được tính ngay khi người được mời xác minh, kể cả khi họ đã xong màn 1 từ trước.
- **Trang `/xac-thuc-email`** thành "Xác minh tài khoản": nút Google; thêm "Nhận link xác minh qua email" khi có máy chủ gửi mail. Có nhắc xác minh ở bản đồ, kho quà và kho quà cuối.
- **Email (SMTP) giờ là tùy chọn:** `EMAIL_TRANSPORT=none` là mặc định. Production cần **Google HOẶC SMTP**; trước đây bắt buộc SMTP.
- **Quên mật khẩu khi không có SMTP:** trang hướng dẫn liên hệ hỗ trợ. Admin dùng nút mới "Tạo link đặt lại mật khẩu" ở chi tiết người chơi:
  - dành cho vai trò OWNER/OPERATOR, bắt buộc nhập lý do;
  - link dùng 1 lần, hạn 24 giờ, chỉ hiện một lần;
  - có audit, không ghi token;
  - đặt lại bằng link này **không** tính là xác minh.
- **Migration `20261217120000_play_without_email_verification`:** chỉ cập nhật dữ liệu, kích hoạt chơi cho tài khoản email đã đăng ký trước đó. Không xóa dữ liệu.
- Admin: cột/số liệu "Đã xác minh" theo xác minh tài khoản.

## 2026-12-17 — Đường cong độ khó mới
- Nhãn độ khó: màn 1–2 **Dễ**, 3–4 **Trung bình**, 5–6 **Khó**, 7–8 **Thử thách**. Bỏ nhãn "Rất khó" và "Khá khó".
- Màn 1–2 dễ hơn để người chơi thấy chinh phục được:
  - ít bước bấm hơn; nhiều ô gợi ý hơn;
  - mạch không đòi suy luận nhiều tầng;
  - ảnh dữ liệu ô tô dày hơn.
- Màn 3–4 hạ một bậc. Màn 5–8 giữ nguyên độ khó.
- Thời gian tham khảo: màn 1 2–4 phút, màn 2 3–5 phút, màn 3 4–6 phút, màn 4 5–7 phút. Tổng ước tính 45–67 phút/lượt, vẫn trong mục tiêu 40–70 phút, nhưng chưa được playtest.
- `DIFFICULTY_VERSION` = `difficulty-v3`. Puzzle đã phát trước đó giữ nguyên; lượt mới dùng thông số mới.
- Điểm, mốc, quà, số lượt: không đổi.

## 2026-12-17 — Tài khoản Game riêng (thay đăng nhập Portal)
- **Đăng ký / đăng nhập bằng email + mật khẩu hoặc Google.** Không còn kết nối Portal để đăng nhập. Gỡ adapter Portal mock/OIDC và route `/auth/callback`.
- Trang mới: `/dang-ky`, `/dang-nhap`, `/quen-mat-khau`, `/dat-lai-mat-khau`, `/xac-thuc-email`. Route Google: `/auth/google/start`, `/auth/google/callback`.
- Mật khẩu băm Argon2id. Token email (xác thực 24 giờ, đặt lại mật khẩu 30 phút, liên kết Google 15 phút) dùng 1 lần, chỉ lưu SHA-256.
- Phải xác thực email trước khi xem bản đồ, chơi, nhận quà, tính referral. Tài khoản Google có email đã xác minh được miễn.
- Gửi email qua SMTP; ở dev, email vào hộp thư giả lập `/dev#hop-thu`.
- Turnstile ở đăng ký, quên mật khẩu, gửi lại email, đăng nhập sau 3 lần sai; production bắt buộc `CAPTCHA_PROVIDER=turnstile`.
- Referral: "tài khoản mới" tính theo thời điểm tạo tài khoản Game; mã mời giữ qua đăng ký email và chuyển hướng Google. Điều kiện hợp lệ và số lượt thưởng **không đổi**.
- Quà cấp vào Portal (gói miễn phí, SSD, ngày sử dụng) hỏi email Portal → trạng thái mới `VERIFIED` ("Đã xác minh TK Portal") do admin đặt. Voucher giữ nguyên.
- Admin: hiển thị email tài khoản (che với vai trò phân tích), phương thức đăng nhập, cột Email Portal, lọc "Đã xác minh".
- Landing / header: CTA "Đăng ký để chơi" + "Đăng nhập". Thể lệ và trang quyền riêng tư cập nhật dữ liệu thu thập.
- Migration `20261217090000_game_accounts` **chỉ thêm** (bảng `oauth_accounts`, `auth_tokens`, `dev_mail_outbox`; cột mới ở `users`, `redemptions`, `auth_states`; ràng buộc email chữ thường). Không xóa dữ liệu.
- Sửa: lỗi "Mật khẩu nhập lại không khớp" giờ hiện cả khi các ô khác còn lỗi.

## 2026-12-17 — Tiêu đề hero
- Tiêu đề: "VƯỢT ẢI GIÁNG SINH" / "TÍCH ĐIỂM SĂN QUÀ" (trước: "…SĂN VPS"). Sửa ở `CAMPAIGN.headline`, nên tiêu đề tab trình duyệt và ảnh chia sẻ (OG) cũng đổi theo.
- H1: giãn dòng 1.06 → 1.18, dòng 2 cách thêm 0.06em để dấu tiếng Việt chữ hoa (Ả, Ể, À) không chạm dòng trên.
- Mỗi vế nằm trọn trên một dòng; cỡ chữ co theo bề rộng màn hình (đã đo vừa từ 320px đến 1920px).

## 2026-12-17 — Hero landing một cột, căn giữa + trang trí Giáng Sinh
- Bỏ cột hình minh họa bên phải (`KeyVisual`). Nội dung hero căn giữa.
- Thêm `app/_components/HeroDecor.tsx` (CSS/SVG thuần, không JavaScript, ẩn với trình đọc màn hình):
  - 7 hộp quà lần lượt mở nắp, bật ra nhãn phần thưởng **có thật trong cơ cấu quà**: CLOUD AMD FREE, VPS AMD FREE, VPS PLATINUM FREE, MÃ 88%, MÃ 70%, +15GB SSD, +30 NGÀY SỬ DỤNG.
  - Theo phương án A: không dùng "+50GB SSD" / "+1 NĂM SỬ DỤNG" vì không có trong cơ cấu quà.
  - Voucher bay (bảng màu voucher của Canh Me) và bông tuyết xoay.
- Từ 1280px trở lên: hộp quà rải hai bên. Dưới 1280px: hàng 7 hộp quà phía trên tiêu đề, nhãn hiện lần lượt.
- Giảm chuyển động: mọi hiệu ứng dừng; desktop hiển thị tĩnh đủ 7 nhãn.

## 2026-12-16 — Design system theo trang Canh Me (interdata.vn/canhme)
- Bảng màu và thành phần giao diện đo trực tiếp (computed style) từ https://interdata.vn/canhme/. Nguồn từng giá trị ở `BRAND_TOKENS.md` (S7).
- Nền tối `#070d1a` với quầng xanh thương hiệu và lưới mạch mảnh. Vàng khuyến mãi dùng gradient `#ff9b32 → #ffc247 → #ffe07a`. Đỏ khuyến mãi dùng `#cf2638 / #a91029 / #ed6271`. Màu nhấn công nghệ đổi từ cyan sang `#5fb6ff`.
- Thành phần mới: nhãn eyebrow, tiêu đề hiển thị in hoa 800, nút CTA có vòng tròn mũi tên, thẻ chương trình xanh, thẻ sáng kiểu thẻ giá, dải băng đỏ chạy chữ, ghi chú/nhãn đỏ, thanh chọn kiểu chu kỳ.
- Header và thanh điều hướng dưới chuyển sang nền trắng với logo màu (như site InterData). Footer trang công khai nền `#031677`.
- Landing: hero kiểu Canh Me, dải băng đỏ (chỉ nhắc lại thông tin đã công khai), khối "Giải thưởng nổi bật" dạng thẻ chương trình + thẻ sáng.
- Không sao chép nội dung quảng cáo của trang Canh Me; DATO và logo giữ nguyên file chính thức.

## 2026-12-16 — v0.2.0 (V2.0, bản nghiệm thu nội bộ, chưa phát hành)
### Thay đổi theo yêu cầu V2.0
- **Gameplay**: 8 màn × 3 minigame = 24 thử thách/lượt trên 4 engine (Nối mạch, Khởi động cụm máy, Điền lưới, Khôi phục ảnh) có biến thể; độ khó tăng dần, 2 màn cuối "Rất khó". Puzzle sinh mới cho từng lượt, server kiểm tra lời giải; tự lưu, chơi lại không tốn lượt.
- **Bỏ hoàn toàn điểm danh** và mở màn theo ngày; chơi hết 8 màn trong một ngày được.
- **Điểm**: 10/minigame, 240/lượt. Mốc 30 Giảm 40% / 90 Tặng 10GB SSD / 150 Tặng 15 ngày sử dụng / 180 Giảm 60% — 1 lần / tài khoản. 240 + đủ 24 minigame → kho quà cuối (1 quà/lượt). 50 suất + tỷ lệ giữ nguyên.
- **Referral**: mỗi 10 bạn hợp lệ +1 lượt, không trần. Hợp lệ khi tài khoản mới, đã xác thực, email đã xác minh, xong đủ màn 1, qua kiểm tra gian lận.
- **Chống gian lận nhiều lớp**:
  - Định danh thiết bị bằng cookie có ký.
  - Tín hiệu rủi ro có trọng số; chung IP hoặc chơi nhanh không bao giờ tự đủ để rà soát.
  - CAPTCHA có điều kiện (none / mock / Turnstile).
  - Trạng thái REVIEW tạm giữ quà và referral; admin kết luận hồ sơ.
  - Không đổi tỷ lệ trúng.
- **Landing teaser**: chỉ hiện thông tin chương trình + 4 quà nổi bật. Bảng quà, bản đồ, hướng dẫn và dashboard chỉ có sau đăng nhập, được chặn ở API.
- **Giao diện mới**:
  - Onboarding cùng DATO, bản đồ hành trình 8 màn, trình chơi cho 4 engine.
  - Kho quà cuối, kho quà, mời bạn, thể lệ V2, quyền riêng tư V2.
  - Design token theo InterData (`BRAND_TOKENS.md`); logo + DATO dùng file chính thức.
- **Âm thanh**: nhạc nền Giáng Sinh tổng hợp (giai điệu public domain + 1 giai điệu tự sáng tác), hiệu ứng theo sự kiện; bật/tắt và âm lượng riêng cho nhạc và hiệu ứng; nhạc chỉ phát sau thao tác của người dùng.
- **Env mới**: `REQUIRE_EMAIL_VERIFIED`, `REQUIRE_PHONE_VERIFIED`, `PORTAL_CLAIM_*_VERIFIED`, `PORTAL_REGISTER_URL`, `SUPPORT_URL`, `CAPTCHA_PROVIDER`, `TURNSTILE_*`.

### Sửa trong đợt kiểm thử V2
- Hộp thoại bị thanh điều hướng mobile che (bỏ stacking context ở `<main>`).
- Thẻ nhiệm vụ và thanh trên trên mobile hẹp.
- Công cụ dev bị CAPTCHA chặn; test không còn phụ thuộc `CAPTCHA_PROVIDER` trong `.env` local.
- Cảnh báo khởi động kiểm tra sai tên file logo/DATO.

## 2026-12-16 — v0.1.0 (bản nghiệm thu nội bộ, chưa phát hành)
### Thêm
- Toàn bộ game "Christmas Server Connect": 8 màn xoay ô dẫn tín hiệu, kiểm tra nghiệm phía server, lưu tiến độ.
- Điểm danh 8 ngày, sổ điểm (ledger) chống cộng trùng, 5 cột mốc, kho báu cuối với 50 suất giới hạn theo trọng số đặc tả.
- Referral "Mời 10 bạn – Nhận thêm 1 lượt chơi" (first-touch, tài khoản mới, vượt màn 1), tín hiệu rủi ro không dựa riêng vào IP.
- Kho quà + gửi yêu cầu nhận quà (hàng đợi thủ công), trang mời bạn có QR, thể lệ sinh từ cấu hình, trang quyền riêng tư.
- Khu admin riêng (TOTP, RBAC, audit, CSV, tạm dừng).
- Công cụ giả lập development (`/dev`) và đăng nhập mock (`/auth/mock`) — 404 ngoài development.
- Docker/Coolify/backup docs; chốt chặn khởi động production.
- Test: unit, integration trên PostgreSQL thật, E2E Playwright (mobile 360/390 + desktop), load test local.

### Sửa
- **Lệch múi giờ 7 giờ** khi phiên PostgreSQL không ở UTC (adapter ghi thời gian không kèm múi giờ) → ép `TimeZone=UTC` cho mọi kết nối + test hồi quy.
- Tách phần Node-only của `instrumentation.ts` (cảnh báo Edge runtime).
- Thay `Math.random()` khi tạo ID tài khoản mock bằng `crypto`.
- Sửa các vi phạm `react-hooks/set-state-in-effect`.

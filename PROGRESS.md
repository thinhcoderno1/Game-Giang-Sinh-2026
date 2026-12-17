# PROGRESS — DATO Christmas Quest 2026

Cập nhật: 17/12/2026 (V2.0 + tài khoản Game riêng). Trạng thái tổng: **Sẵn sàng tích hợp và nghiệm thu** — KHÔNG phải "Sẵn sàng production" (chưa có SMTP / Google OAuth / Turnstile thật, chưa playtest, chưa chạy Docker/staging).

## Mỗi màn 1 minigame (17/12/2026)
- 8 màn × 1 minigame, 30 điểm/màn, mốc & quà giữ nguyên; referral cần xong 3 màn đầu. Lượt cũ được xử lý an toàn (không cộng điểm thừa).
- lint, typecheck, 263/263 test, build PASS; E2E 43 passed / 8 skipped. Chờ playtest thời gian (OI-D-04).

## Quà v3 + mã voucher (17/12/2026)
- Bảng quà mốc và kho quà cuối mới. Ẩn số lượng quà. Mã chung (≤50%) và mã riêng (≥60%). Có trang Admin "Mã voucher".
- Chờ: InterData duyệt tỷ lệ trúng (OI-R-01), pháp chế (OI-R-02), nạp mã thật (OI-R-03).

## Độ khó v4 + hướng dẫn Cách chơi (17/12/2026)
- Màn 1–3 "Dễ", 4–6 "Trung bình" (đủ mốc 180 điểm / Giảm 60%), 7–8 "Thử thách". Hướng dẫn Mục tiêu → Cách chơi → Mẹo cho từng loại minigame.
- lint, typecheck, 261/261 test, build PASS; E2E player + screens 18/18 PASS. Chờ playtest thời gian (OI-D-01).

## Tài khoản Game độc lập (17/12/2026)

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| Đăng ký email + mật khẩu | ✅ Xong | Họ tên tiếng Việt, email duy nhất (không phân biệt hoa/thường), mật khẩu ≥ 8 (cho phép passphrase dài), Argon2id; kiểm tra cả client & server; lỗi dưới từng ô; Turnstile + rate limit |
| Xác minh tài khoản | ✅ Xong (chờ Google Client ID) | 17/12: KHÔNG cần để chơi. Xác minh 1 lần bằng Google khi mở kho quà / dùng quà / để lượt mời được tính. Link email là tùy chọn khi có SMTP |
| Đăng nhập | ✅ Xong | Ghi nhớ đăng nhập (30 ngày) hoặc phiên trình duyệt; quay lại trang trước; thông báo chung khi sai; CAPTCHA sau 3 lần sai |
| Quên / đặt lại mật khẩu | ✅ Xong | Có SMTP: link qua email (30 phút). Chưa có SMTP: liên hệ hỗ trợ → admin tạo link 1 lần (24 giờ). Đặt lại xong thu hồi mọi phiên |
| Google | ✅ Xong (chờ Client ID) | Code + PKCE + state + nonce; tạo mới / đăng nhập / liên kết an toàn (tài khoản email đã xác thực phải nhập mật khẩu mới liên kết) |
| Referral | ✅ Giữ nguyên điều kiện | Mã mời giữ qua đăng ký email & chuyển hướng Google; "tài khoản mới" = tài khoản Game tạo trong thời gian chương trình |
| Nhận quà cấp vào Portal | ✅ Xong | Hỏi email Portal + link đăng ký Portal → "Chờ xác minh" → admin xác minh/cấp/từ chối |
| Giao diện | ✅ Xong | Trang `/dang-nhap`, `/dang-ky`, `/quen-mat-khau`, `/dat-lai-mat-khau`, `/xac-thuc-email`; mobile-first; chuyển tab có hiệu ứng |
| Kiểm thử | ✅ Đã chạy | Xem TEST_REPORT.md §0 |

## V2.0 (thay thế V1 ở mọi điểm mâu thuẫn)

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| Gỡ cơ chế V1 | ✅ Xong | Bỏ điểm danh, mở màn theo ngày, route/bảng/test liên quan; migration V2 thay migration khởi tạo V1 (OI-V2-15) |
| Gameplay 8 màn × 3 minigame | ✅ Xong (chờ playtest) | 4 engine (circuit, lights, grid, nonogram) có biến thể; sinh puzzle bằng `crypto` phía server; mọi puzzle được kiểm tra có lời giải trước khi phát; tự lưu, chơi lại; thứ tự mở khóa tuần tự. Độ khó/thời lượng chưa đo với người thật (OI-V2-02) |
| Điểm, mốc, kho quà cuối | ✅ Xong | 10/minigame, 240/lượt; mốc 30/90/150/180 một lần / tài khoản; 240 + 24/24 → kho quà cuối, 1 quà/lượt; 50 suất & tỷ lệ giữ nguyên |
| Lượt chơi & referral | ✅ Xong | 1 lượt mặc định; 10 referral hợp lệ = +1 lượt, không trần; điều kiện hợp lệ V2 (tài khoản mới, xác thực, email xác minh, xong đủ màn 1, qua kiểm tra gian lận) |
| Chống gian lận nhiều lớp | ✅ Xong (Turnstile chưa bật) | Định danh thiết bị (cookie ký), tín hiệu có trọng số theo nhóm, CAPTCHA có điều kiện (mock ở dev), REVIEW tạm giữ quà/referral, hàng đợi admin, audit. IP/tốc độ không bao giờ đủ để REVIEW; không đổi tỷ lệ quà |
| Landing teaser + trang công khai | ✅ Xong | Chỉ teaser + 4 quà nổi bật; bảng quà/bản đồ/hướng dẫn chỉ sau đăng nhập, chặn ở API |
| Giao diện trong game | ✅ Xong | Onboarding DATO, bản đồ 8 màn, trình chơi 4 engine, kho quà cuối, kho quà, mời bạn (QR), xem lại hướng dẫn, CAPTCHA, nhạc/hiệu ứng có chỉnh âm lượng riêng |
| Design system | ✅ Xong (chờ Brand xác nhận) | `BRAND_TOKENS.md`; logo + DATO file chính thức (OI-V2-04) |
| Admin | ✅ Xong | Thống kê theo minigame, tín hiệu rủi ro, kết luận hồ sơ CLEARED/CONFIRMED |
| Kiểm thử | ✅ Đã chạy | 231 unit/integration, 22 E2E (3 viewport), load test local — `TEST_REPORT.md` |
| Triển khai | ⚠️ Tài liệu xong, chưa chạy Docker | Chưa có phê duyệt dựng staging/Coolify |

## Cách chơi thử local
1. `pnpm db:dev` (PostgreSQL nhúng) → `pnpm dev` → mở http://localhost:3000.
2. Vào `/dev` → đặt đồng hồ giả lập trong thời gian chương trình (vd. 18/12/2026 09:00) và trạng thái ACTIVE.
3. "Đăng ký để chơi" → đăng ký bằng email bất kỳ → vào chơi ngay. Muốn thử xác minh: trang "Xác minh tài khoản" → "Nhận link xác minh qua email" → mở `/dev#hop-thu`. Hoặc dùng "Đăng nhập nhanh bằng tài khoản giả lập" (chỉ dev).
4. Muốn thử màn khó ngay: `/dev` → "Nhảy tới minigame" (vd. 7.1). Nút "Giải hộ (DEV)" chỉ có ở development.

## Việc tiếp theo (cần InterData)
1. Google OAuth Client + Cloudflare Turnstile (OI-A-01) — SMTP không còn bắt buộc; link đăng ký Portal; xác nhận loại quà cấp vào Portal (OI-A-05).
2. Playtest ≥ 5 người để chỉnh độ khó / thời lượng (OI-V2-02).
3. Brand xác nhận token & quyền dùng logo/DATO (OI-V2-04); nghe thử nhạc (OI-V2-05).
4. Legal duyệt thể lệ (mức công bố cơ cấu quà) & trang quyền riêng tư (OI-V2-09, OI-V2-13).
5. Chọn & đăng ký CAPTCHA (Turnstile) (OI-V2-07); phân công người rà soát REVIEW (OI-V2-11).
6. Phê duyệt để dựng staging trên Coolify (build Docker, load test thật).

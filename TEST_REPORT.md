# TEST_REPORT — DATO Christmas Quest 2026 (V2.0)

Lần chạy: **16/12/2026**, máy dev Windows 11, Node 24, PostgreSQL 17 nhúng (cổng 54329), Chromium (Playwright).
Mọi số liệu dưới đây là **kết quả chạy thật trong lần này**. Mục nào chưa chạy ghi **NOT RUN**, kèm lý do.

## 0d. Mỗi màn 1 minigame — 17/12/2026
| Lệnh | Kết quả |
|---|---|
| `pnpm lint`, `pnpm typecheck` | PASS |
| `pnpm test` | **263/263 PASS** (15 file) — gồm test mới: lượt tạo trước thay đổi (điểm minigame 2–3 cũ bị bỏ qua, minigame dở khác loại vẫn chấm đúng), thứ tự màn, 30 điểm/màn, mốc sau màn 1/3/5/6, referral 3 màn |
| `pnpm exec playwright test` (dev server) | **43 passed, 8 skipped** (4,7 phút; skip giống các lần trước) |
| `pnpm build` | PASS |
| Migration `20261217180000_one_game_per_level` | Áp thành công trên dato_test, dato_dev, dato_real |

## 0c. Quà v3 + mã voucher — 17/12/2026
| Kiểm tra | Kết quả |
|---|---|
| `pnpm lint`, `pnpm typecheck` | PASS |
| `pnpm test` | 273/273 PASS (15 file; mới: `reward-codes.test.ts` 10 test, `draw.test.ts` viết lại theo bảng quà v3) |
| E2E toàn bộ (3 viewport) | 43 PASS, 8 skip (theo thiết kế) |

Các test mới:
- mã chung dùng chung và thay được;
- mã riêng khác nhau cho từng lượt trúng, không trùng khi nhận đồng thời;
- hết mã → "đang chuẩn bị", nạp thêm sẽ tự gán bù theo thứ tự trúng;
- DB chặn gán một mã cho hai quà và chặn hai mã chung cho một quà;
- chưa xác minh → mã bị ẩn;
- phân quyền Analyst/Operator;
- audit không chứa giá trị mã;
- API kho báu không lộ số lượng.

Lỗi tìm thấy và đã sửa: công cụ dev đặt tồn kho nhầm bản cấu hình cũ (thiếu lọc `configVersion`).

## 0b. Độ khó v4 + hướng dẫn Cách chơi — 17/12/2026
| Kiểm tra | Kết quả |
|---|---|
| `pnpm lint`, `pnpm typecheck` | PASS |
| `pnpm test` | 261/261 PASS (14 file) |
| `pnpm build` | PASS |
| E2E `player` + `screens` (mobile-360, mobile-390, desktop) | 18/18 PASS |
| Sinh đề 24 minigame × 40 seed | 40/40 có lời giải, không rơi vào đề dự phòng, sinh chậm nhất 48 ms |
| Độ khó nối mạch (điểm đo nội bộ) | tăng đều: 141 → 187 → 245 → 324 → 385 → 567 → 679 |

- Lỗi tìm thấy và đã sửa: đèn 3×3 bấm 1 lần chỉ có 9 đề → test "mỗi lượt có bộ puzzle riêng" bắt được. Đã đổi thứ tự để màn 1 mở đầu bằng Sudoku mini (nhiều đề); test giữ nguyên.
- E2E: đóng hộp thoại "Cách chơi" ở lần đầu; đợi "Giải hộ" (dev) phản hồi xong rồi mới bấm "Kiểm tra". Trước đây có lỗi canh thời gian trong test.

## 0a. Bỏ xác thực email / SMTP tùy chọn — lần chạy 17/12/2026 (sau)

| Kiểm tra | Kết quả |
|---|---|
| `pnpm lint`, `pnpm typecheck` | PASS — 0 lỗi |
| `pnpm test` | PASS — **262/262**, 14 file. 13 test cũ viết theo luật "phải xác thực email mới được chơi" đã được sửa theo luật mới; thêm 3 test mới. |
| `pnpm build` | PASS |
| E2E `auth.spec.ts` (360 / 390 / desktop) | PASS — **21/21** |
| E2E còn lại (`player`, `screens`, `security`) | 17 PASS, 8 bỏ qua có chủ đích. 2 lỗi lần đầu do trang biên dịch chậm ngay sau khi khởi động lại dev server; chạy lại desktop: 6/6 PASS |

Ca kiểm thử mới:
- Đăng ký → vào chơi ngay, có lượt mặc định.
- Chưa xác minh tài khoản: bị chặn mở kho quà cuối và gửi yêu cầu dùng quà, ở cả API và giao diện.
- Xác minh bằng Google khi đang đăng nhập.
- Xác minh qua link email (hộp thư dev).
- Người được mời xong màn 1 trước rồi mới xác minh → lượt mời được tính ngay.
- Admin tạo link đặt lại mật khẩu:
  - vai trò ANALYST bị chặn, bắt buộc nhập lý do;
  - link hạn 24 giờ, dùng 1 lần, audit không chứa token;
  - đặt lại bằng link này không tính là xác minh.
- Production thiếu cả Google lẫn SMTP → từ chối khởi động; có Google, không có SMTP → hợp lệ.

## 0. Tài khoản Game riêng — lần chạy 17/12/2026

| Kiểm tra | Kết quả |
|---|---|
| `pnpm lint` | PASS — 0 lỗi |
| `pnpm typecheck` | PASS — 0 lỗi |
| `pnpm test` (unit + integration, PostgreSQL thật) | PASS — **259/259**, 14 file (trong đó `auth.test.ts` 26 test) |
| `pnpm build` | PASS |
| E2E toàn bộ (`pnpm exec playwright test`, 3 viewport) | **40 passed, 8 skipped** (test bảo mật API chỉ chạy desktop), **3 failed** — cả 3 ở mobile-390, do **rate limit đăng ký 30 lần/10 phút/IP** chặn (hai lần chạy liên tiếp đã đăng ký khoảng 40 tài khoản từ cùng máy). Chạy lại `auth.spec.ts` mobile-390 sau khi hết cửa sổ: **7/7 PASS**. Đây là bảo vệ hoạt động đúng, không phải lỗi chức năng. |
| Google OAuth thật | **NOT RUN** — chưa có Client ID. Logic tạo/đăng nhập/liên kết kiểm bằng integration test (`resolveGoogleIdentity`) |
| SMTP thật | **NOT RUN** — chưa có máy chủ SMTP; E2E dùng hộp thư giả lập |
| Turnstile thật | **NOT RUN** — chưa có key; E2E dùng CAPTCHA mock |

Ca kiểm thử theo yêu cầu:

| Ca | Ở đâu | Kết quả |
|---|---|---|
| Đăng ký thành công; lỗi dưới từng ô (trống, email sai, mật khẩu ngắn, nhập lại không khớp); hiện/ẩn mật khẩu; autocomplete | E2E `auth.spec` + integration | PASS |
| Email đã tồn tại (khác hoa/thường) | E2E + integration | PASS |
| Xác thực email; link dùng 1 lần; hết hạn; gửi lại (chờ 60 giây, tối đa 5/giờ) | E2E + integration | PASS |
| Chưa xác thực → không vào bản đồ (trang chuyển hướng, API trả 403) | E2E | PASS |
| Đăng nhập đúng/sai (thông báo chung), quay lại trang trước, CAPTCHA sau 3 lần sai | E2E + integration | PASS |
| Ghi nhớ đăng nhập (cookie 30 ngày) / không ghi nhớ (cookie phiên); HttpOnly + SameSite=Lax | E2E | PASS |
| Giữ phiên khi tải lại; đăng xuất; truy cập trái phép sau đăng xuất (401 / chuyển đăng nhập) | E2E | PASS |
| Quên mật khẩu (không tiết lộ email), đặt lại, link 1 lần, thu hồi phiên cũ | E2E + integration | PASS |
| Google: tạo mới, đăng nhập lại, liên kết với tài khoản email (chưa xác thực / đã xác thực → cần mật khẩu), xung đột | integration | PASS |
| Referral qua link → đăng ký email: ghi nhận "chờ", chưa cộng thưởng; qua Google; không tự mời; không trùng | E2E + integration | PASS |
| Nhận quà cấp vào Portal: bắt buộc email Portal, "Chờ xác minh", admin xác minh → cấp / từ chối | E2E + integration | PASS |
| Chức năng game cũ (hành trình 8 màn, điểm, mốc, kho quà, admin) | E2E `player.spec` + integration | PASS |
| Mobile 360 / 390 / desktop 1366, không tràn ngang | E2E | PASS |

## 1. Tổng hợp

| Kiểm tra | Lệnh | Kết quả |
|---|---|---|
| Lint | `pnpm lint` | PASS — 0 lỗi |
| TypeScript strict | `pnpm typecheck` | PASS — 0 lỗi |
| Unit + Integration (PostgreSQL thật, DB `dato_test`) | `pnpm test` | PASS — **231/231** test, 13 file |
| Build production | `pnpm build` | PASS |
| E2E Playwright (mobile 360, mobile 390, desktop 1366) | `pnpm exec playwright test` | PASS — **22 passed**, 8 bỏ qua có chủ đích (4 test bảo mật API chỉ chạy ở desktop) |
| Load test (bản build production, DB `dato_load`) | `pnpm load:test` | ĐÃ CHẠY — mục 4 |
| Docker build / compose | — | **NOT RUN**: máy không có Docker |
| Portal auth thật (OIDC) | — | **NOT RUN**: chưa có contract Portal |
| Playtest độ khó với người thật | — | **NOT RUN** (OI-V2-02) |

Phân bố test: engine circuit 8, generator 10, 4 engine V2 (lights / grid / nonogram / circuit) 32, quy tắc rủi ro 11, âm thanh 46, xác suất bốc quà 29, env/startup guard 12, admin-security 11, core V2 23, quà + referral + chống gian lận 25, admin 16, dev tools 5, múi giờ DB 3.

## 2. Kiểm tra theo yêu cầu V2

| Yêu cầu V2 | Kết quả | Bằng chứng |
|---|---|---|
| 8 màn × 3 minigame = 24, 4 engine có biến thể | PASS | integration core "đa dạng engine"; unit `engines.test` |
| Mọi puzzle có lời giải; server kiểm tra | PASS | integration core: sinh đủ 24 minigame, `engine.check` trên lời giải; unit: nhiều seed mỗi biến thể |
| Mỗi lượt sinh puzzle mới | PASS | integration core (lượt 2 khác lượt 1) |
| Bỏ điểm danh & mở màn theo ngày; chơi hết 8 màn trong 1 ngày | PASS | integration core "cả 8 màn trong CÙNG MỘT NGÀY"; không còn route/bảng điểm danh |
| Thứ tự: minigame/màn sau khóa cho tới khi xong cái trước | PASS | integration core |
| Tự lưu tiến độ, chơi lại minigame không tốn lượt | PASS | integration GAME-09 (lưu, khôi phục, chơi lại giữ nguyên thử thách) |
| 10 điểm/minigame; mốc 30/90/150/180; 1 lần / tài khoản | PASS | integration POINT-V2-02, MILESTONE-ACCOUNT; E2E: xong màn 1 → 30 điểm → "Giảm 40%" vào kho quà |
| 240 điểm + đủ 24 minigame → kho quà cuối, 1 quà/lượt | PASS | integration POINT-V2-03; E2E kho quà cuối; load test kịch bản 4 |
| 50 suất giới hạn, tỷ lệ, hết suất | PASS (giữ nguyên V1) | unit `draw.test` + integration PRIZE + load test kịch bản 3, 5 |
| 1 lượt mặc định; 10 referral hợp lệ = +1 lượt, không trần | PASS | integration REF-V2-01/02 |
| Referral hợp lệ: tài khoản MỚI + xác thực + email xác minh + xong ĐỦ màn 1 + qua kiểm tra gian lận | PASS | integration REF-V2 + ANTI-FRAUD |
| Không loại người chơi chỉ vì chung IP / chơi nhanh | PASS | unit `risk-rules` (IP + tốc độ không bao giờ đủ REVIEW); integration "cùng IP vẫn hợp lệ" |
| Không đổi tỷ lệ trúng theo điểm rủi ro | PASS | integration ANTI-FRAUD (tỷ lệ trước/sau như nhau) |
| Tài khoản nghi vấn → REVIEW, tạm giữ quà/referral; admin kết luận | PASS | integration ANTI-FRAUD + admin V2 (CLEARED / CONFIRMED) |
| CAPTCHA có điều kiện | PASS | integration "CAPTCHA có điều kiện" (rủi ro thấp không hỏi, ≥30 bị hỏi, token sai bị chặn, token đúng chơi tiếp, không đổi trạng thái); E2E: CAPTCHA mock xuất hiện sau khi dev tool giải tức thì, tick → mở kho quà được |
| Landing công khai chỉ là teaser; bảo vệ ở API | PASS | E2E `security.spec` "V2 §6": API public không có tồn kho / xác suất / bảng quà / minigame; HTML landing không lộ; `/api/campaign/prizes`, `/api/runs/*` → 401 khi chưa đăng nhập; `/game` chuyển hướng đăng nhập |
| Đăng nhập / xem hướng dẫn không tiêu lượt | PASS | integration core + E2E (số lượt đã dùng = 0 sau đăng nhập, onboarding, xem lại hướng dẫn) |
| Bảo mật API (CSRF, Origin, IDOR) | PASS | E2E SEC-01: thiếu CSRF / Origin lạ / token giả → 403; người B đọc bản đồ / minigame / nộp bài / mở kho quà / dev solve của lượt người A → 404 |
| Responsive | PASS | E2E: không tràn ngang ở 360 / 390 / 1366 trên landing, thể lệ, bản đồ, minigame, kho quà, mời bạn, hướng dẫn |
| Âm thanh | PASS (logic) | unit `music.test` (46). **Chưa nghe thử bằng tai** (OI-V2-05) |

## 3. Lỗi tìm thấy và đã sửa trong đợt này

1. **Thanh điều hướng dưới (mobile) che nút trong hộp thoại.**
   - Triệu chứng: ở 360/390px không bấm được "Bỏ qua hướng dẫn" trong onboarding (E2E phát hiện).
   - Nguyên nhân: `<main>` có `z-10` tạo stacking context, nhốt mọi hộp thoại (onboarding, hoàn thành minigame, CAPTCHA, chi tiết màn, gửi yêu cầu nhận quà) dưới thanh trên/dưới.
   - Đã sửa: bỏ `z-10` ở `<main>` (`components/campaign/AppShell.tsx`).
2. **Thẻ nhiệm vụ trên mobile ép tiêu đề thành cột hẹp** (1–2 chữ mỗi dòng). Đã sửa: xếp dọc ở màn hình dưới 640px (`app/styles/game.css`).
3. **Thanh trên ở 360px**: nút Đăng xuất bị cắt mép. Đã thu gọn khoảng cách ở màn hình dưới 380px.
4. **Công cụ dev (`skipTo`, `eligibleRun`) bị chặn bởi CAPTCHA** khi `.env` local bật `CAPTCHA_PROVIDER=mock`.
   - Nguyên nhân: giải tức thì sinh tín hiệu FAST_SOLVE, điểm rủi ro lên 30.
   - Đã sửa: công cụ dev (chỉ dev/test, 404 ở production) coi như đã qua CAPTCHA. Người chơi thật vẫn bị hỏi như bình thường.
   - Test integration giờ cố định `CAPTCHA_PROVIDER=none`, không phụ thuộc `.env` local. CAPTCHA có test riêng ở chế độ mock.
5. **Cảnh báo khởi động sai** "thiếu logo/DATO" do kiểm tra tên file cũ. Đã đổi sang đúng file chính thức đang dùng.

## 4. Load test (đo thật, local)

**Môi trường:**
- Bản build production (`next start`, 1 tiến trình) và PostgreSQL nhúng chạy trên **cùng một máy dev Windows**; công cụ tạo tải cũng chạy trên chính máy đó.
- DB riêng `dato_load`; đồng hồ giả lập 18/12/2026 09:00 (GMT+7).
- Mọi yêu cầu trong một kịch bản được bắn **cùng một lúc**.
- **Không suy ra năng lực production từ các số này** — phải đo lại trên staging.

| Kịch bản | Yêu cầu | p50 (ms) | p95 (ms) | Kết quả |
|---|---|---|---|---|
| 500 người GET dashboard (lần đầu, tạo hồ sơ) | 500 | 4 983 | 5 204 | 500 × 200 |
| 500 người GET dashboard (lần 2) | 500 | 3 331 | 3 531 | 500 × 200 |
| 500 người POST bắt đầu lượt | 500 | 3 288 | 4 371 | 500 × 200 |
| 500 người POST bắt đầu minigame 1.1 (sinh puzzle phía server) | 500 | 4 590 | 4 618 | 500 × 200 |
| 50 người mở kho quà cuối cùng lúc | 50 | 636 | 715 | 50 × 200 |
| 1 người gửi 50 yêu cầu mở kho quà cùng lượt | 50 | 143 | 197 | 10 × 200 (cùng 1 quà) + 40 × 429; **đúng 1 quà** |
| 50 người tranh 1 suất cuối (VPS 88% còn 1, quà giới hạn khác hết) | 50 | 531 | 638 | 50 × 200; **đúng 1 người trúng**, còn 0; 0 quà giới hạn đã hết bị phát |

**Bất biến sau kịch bản 3 và 5** (đều đúng):
- Số quà cấp thêm = số suất bị trừ.
- Tồn kho không âm.
- 0 lượt có 2 quà cuối.
- 0 tài khoản có 2 quà FREE.

**Nhận xét:**
- Không có lỗi 5xx và không phát vượt tồn kho.
- Thông lượng khoảng 95–145 yêu cầu/giây trên một tiến trình, cùng máy với DB và công cụ tạo tải.
- 500 yêu cầu dồn trong cùng một giây phải xếp hàng 3–5 giây. Người dùng thật đến rải rác nên độ trễ thực tế thấp hơn, nhưng phải đo trên staging.

**Ghi chú cách chạy:** server phải chạy với `APP_BASE_URL` trùng địa chỉ load test (`http://localhost:3100`). Nếu không, mọi POST bị chặn `403 CSRF_FAILED`, tức lớp CSRF hoạt động đúng. Lần chạy đầu gặp đúng lỗi này và **không được tính**.

## 5. Chưa kiểm thử / giới hạn
- Docker image, compose, Coolify: NOT RUN (không có Docker).
- Portal OIDC thật, claim email/SĐT đã xác minh: NOT RUN (OI-01, OI-V2-06).
- Cloudflare Turnstile: NOT RUN (chưa có key, OI-V2-07). Chỉ kiểm thử CAPTCHA mock.
- Safari / Firefox / thiết bị thật: NOT RUN (chỉ Chromium giả lập viewport).
- Playtest độ khó và thời lượng 40–70 phút: NOT RUN (OI-V2-02).
- Nhạc nền / hiệu ứng: chưa nghe thử bằng tai (OI-V2-05).
- Giao diện admin trên trình duyệt: chưa có E2E (service + quyền đã có integration test).

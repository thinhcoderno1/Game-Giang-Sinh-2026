# CLAUDE.md — Quy tắc làm việc lâu dài cho coding agent

Dự án: **DATO Christmas Quest 2026** (InterData). Nguồn chuẩn: **Yêu cầu cập nhật V2.0** (16/12/2026, ghi tóm tắt ở mục "Cơ chế V2" bên dưới) — V2 THAY THẾ V1 ở mọi điểm mâu thuẫn; phần không đổi vẫn theo `DATO_Christmas_Quest_2026_Vibe_Coding_Spec.md` (V1).
Người quản lý dự án không lập trình: giải thích quyết định nghiệp vụ bằng tiếng Việt dễ hiểu, nêu phương án + ảnh hưởng.

## Cơ chế V2 (không tự ý thay đổi)
- **8 màn × 1 minigame = 8 thử thách/lượt** (quyết định người quản lý 17/12/2026 — trước đây 3 minigame/màn; tiến độ minigame 2–3 của lượt cũ bị bỏ qua khi tính điểm, xem `inCurrentLayout`/`CURRENT_CHALLENGE_KEY`), 4 engine (`lib/game/engines`: circuit, lights, grid, nonogram) có biến thể. Độ khó (difficulty-v4, 17/12/2026): màn 1–3 rất dễ (hiển thị "Dễ"), 4–6 dễ (hiển thị "Trung bình") để đa số khách đạt mốc 30→180 (Giảm 60%); màn 7–8 khó/rất khó (hiển thị "Thử thách"). Không hiển thị "Khó"/"Rất khó". Mỗi loại minigame có hướng dẫn Mục tiêu → Cách chơi → Mẹo (`components/game/HowTo.tsx`), tự mở lần đầu. Ước 18–33 phút/lượt (chờ playtest). Mọi puzzle phải có lời giải; server kiểm tra bằng `engine.check()`.
- **Không còn điểm danh**, không mở màn theo ngày, không bắt chờ — chơi hết 8 màn trong 1 ngày được.
- 30 điểm/màn (1 minigame), 240/lượt; mốc 30/90/150/180 đạt sau màn 1/3/5/6. Quà v3 (17/12/2026, `CONFIG_VERSION 2026.12.17-v3`): mốc 30/90/150/180 = Voucher VPS giảm 20% / +3 tháng sử dụng / giảm 35% / giảm 45% — **1 lần / tài khoản**. 240 + đủ 8 màn = mở kho quà cuối (1 quà/lượt): 7 quà giới hạn (tổng 19 suất) + 4 voucher "giảm 50% + …" không giới hạn; tỷ lệ trúng là đề xuất chờ duyệt (OI-R-01); hết suất → chuyển sang quà không giới hạn. **KHÔNG hiển thị số lượng quà cho người chơi.** Mã: giảm ≤50% = mã chung/quà, giảm ≥60% = mã riêng/lượt trúng (`reward_codes`, Admin → Mã voucher); mã chỉ hiện khi đã xác minh tài khoản; dịch vụ FREE cấp qua Portal (hàng đợi đổi quà).
- 1 lượt mặc định; mỗi 10 referral hợp lệ +1 lượt (không trần). Referral hợp lệ = tài khoản Game MỚI + đã XÁC MINH tài khoản (Google; hoặc link email nếu có SMTP) + xong ĐỦ 3 màn đầu trong một lượt (`REFERRAL.qualifyingLevels`) + qua kiểm tra chống gian lận. Không thưởng mốc trung gian.
- Tài khoản Game (17/12/2026): đăng ký là chơi được ngay, không xác thực email. Xác minh (`emailVerifiedAt`, bằng Google) chỉ bắt buộc khi mở kho quà / dùng quà / tính referral — kiểm tra ở API (`requireVerifiedUser`, `verificationGap`). Chơi dùng `requirePlayer`/`playGap`. SMTP tùy chọn (`EMAIL_TRANSPORT=none` mặc định).
- Chống gian lận nhiều lớp (`lib/security/risk*.ts`, `captcha.ts`, `device.ts`): KHÔNG loại người chơi chỉ vì chung IP hoặc chơi nhanh; KHÔNG dùng điểm rủi ro để đổi tỷ lệ trúng; tài khoản nghi vấn → REVIEW (giữ referral/quà) để admin rà soát.
- Landing công khai chỉ là teaser; bản đồ, bảng quà, dashboard, hướng dẫn chi tiết CHỈ sau đăng nhập — bảo vệ ở API, không chỉ ẩn bằng CSS. Đăng nhập/xem hướng dẫn KHÔNG tiêu lượt.
- Thương hiệu: token trong `app/globals.css`, nguồn ở `BRAND_TOKENS.md`. Logo/DATO dùng file & component chính thức (`components/brand`).

## Khi bắt đầu một phiên mới
1. Đọc `PROGRESS.md`, `OPEN_ISSUES.md`, `IMPLEMENTATION_PLAN.md` để biết trạng thái.
2. Chạy `pnpm db:dev` (PostgreSQL nhúng) hoặc `docker compose up -d db`, rồi `pnpm test`.
3. Cập nhật `PROGRESS.md` sau mỗi phase, `CHANGELOG.md` khi thay đổi đáng kể, `TEST_REPORT.md` khi chạy test.

## Không bao giờ được làm
- Thay đổi thông số nghiệp vụ (điểm, mốc, xác suất, số suất, thời gian) khác đặc tả. Mọi thông số nằm trong `lib/campaign/definition.ts`.
- Suy đoán API Portal InterData, scrape Portal, yêu cầu/lưu mật khẩu Portal, truy cập DB production của InterData.
- Để frontend quyết định điểm, phần thưởng, kết quả thắng màn. Server luôn kiểm tra.
- Dùng `Math.random()` cho phần thưởng hoặc sinh puzzle phía server (dùng `crypto`).
- Bỏ qua unique constraint / transaction và chỉ kiểm tra `if not exists` trong code.
- Bật mock auth hoặc dev tools trên production (startup phải fail — xem `lib/env.ts`).
- Tạo số người chơi, người trúng thưởng, review giả. Vẽ lại logo InterData hoặc tạo mascot thay DATO.
- Dùng cụm "Giảm thêm" — chỉ dùng "Giảm".
- Push Git, deploy, sửa DNS, tạo tài nguyên cloud khi chưa được người quản lý phê duyệt.
- Vô hiệu hóa/xóa test đang fail để build qua; bỏ qua lỗi TypeScript.
- Tuyên bố "Sẵn sàng production" khi Portal auth thật chưa tích hợp & kiểm thử.

## Kiến trúc
- `lib/game/engines/*` — 4 engine puzzle thuần TypeScript (dùng chung client/server, không chứa bí mật); `lib/game/{engine,generator,solver}.ts` là lõi của engine circuit.
- `lib/services/challenges.ts` — bắt đầu/lưu/nộp minigame; `run-eval.ts` — điểm & mốc; `rewards.ts` — kho quà cuối.
- `lib/campaign`, `lib/points`, `lib/rewards`, `lib/referrals`, `lib/runs` — nghiệp vụ server (import `server-only`).
- `lib/auth` — Portal adapter (mock/oidc), session, admin auth, RBAC.
- `lib/security` — CSRF, rate limit, validation, audit.
- `app/api/*` — route handlers mỏng: auth → validate (Zod) → service → `ok()/fail()`.
- `prisma/schema.prisma` + `prisma/migrations` — mọi thay đổi DB qua migration; ràng buộc đặc biệt (partial unique, CHECK) viết SQL trong migration.
- Thời gian: lưu UTC, tính ngày nghiệp vụ theo `Asia/Ho_Chi_Minh` qua `lib/campaign/time.ts`; dùng `getNow()` (hỗ trợ đồng hồ giả lập CHỈ ở development).

## Quy ước
- TypeScript strict, không `any` trừ khi có lý do ghi chú.
- Response API: `{ ok: true, data }` hoặc `{ ok: false, error: { code, message, retryable } }`.
- Mọi mutation: POST + CSRF (Origin + token header) + rate limit + Zod + transaction + idempotency.
- Lock order trong transaction: `campaign_users` → `game_runs` → `reward_inventory` (theo id tăng dần).
- Lệnh kiểm tra trước khi kết thúc phase: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.

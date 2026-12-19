# DATO Christmas Quest 2026 — InterData

Web game Giáng sinh 2026 của InterData: **"Vượt ải Giáng sinh – Tích điểm săn VPS"**.
Người chơi cùng mascot DATO giải 8 màn đố **Christmas Server Connect** (xoay ô đường truyền để nối máy chủ), điểm danh hằng ngày, tích điểm qua 5 cột mốc và mở kho báu cuối.

Đặc tả gốc: [`DATO_Christmas_Quest_2026_Vibe_Coding_Spec.md`](DATO_Christmas_Quest_2026_Vibe_Coding_Spec.md).

## Trạng thái hiện tại

> **Sẵn sàng tích hợp và nghiệm thu — CHƯA sẵn sàng production.**

Lý do chưa thể mở chương trình thật (chi tiết trong [`OPEN_ISSUES.md`](OPEN_ISSUES.md)):

- Tạo tài khoản Game bằng email và mật khẩu. Google hỗ trợ đăng nhập và xác minh tài khoản đã có. Người chơi có thể chơi ngay sau khi đăng ký và cần xác minh email để nhận quà hoặc mời bạn bè. Ở máy dev, email gửi vào **hộp thư giả lập** (`/dev#hop-thu`). Xem cấu hình SMTP, Google OAuth và Turnstile trong [`DEPLOYMENT_COOLIFY.md`](DEPLOYMENT_COOLIFY.md) mục 4A–4C.
- Chưa có file logo InterData và mascot DATO chính thức (đang hiển thị khung placeholder có nhãn).
- Thể lệ, điều kiện sử dụng quà, ngân sách, pháp lý khuyến mại chưa được InterData phê duyệt.
- Docker image **chưa được build thử** (máy phát triển không có Docker).

Production được thiết kế để **tự từ chối khởi động** nếu còn dùng mock auth, bật công cụ dev, thiếu Turnstile, thiếu cả Google lẫn SMTP, dùng secret mẫu, URL không HTTPS hoặc thiếu logo/DATO (`instrumentation.ts`, `lib/env.ts`).

## Yêu cầu máy

- Node.js 22 trở lên (đã dùng 24), pnpm 10 (`npm install -g pnpm@10`).
- PostgreSQL: **không cần cài** — lệnh `pnpm db:dev` chạy PostgreSQL 17 nhúng (chỉ cho dev/test). Nếu có Docker, có thể dùng `docker compose up -d db` thay thế.

## Chạy thử trên máy (từng bước)

Mở terminal tại thư mục dự án:

```bash
# 1. Cài thư viện (một lần)
pnpm install

# 2. Tạo file cấu hình local (một lần) — rồi mở .env, thay 2 secret bằng chuỗi ngẫu nhiên:
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

# 3. Chạy PostgreSQL nhúng — ĐỂ CỬA SỔ NÀY MỞ, mở terminal khác cho các bước sau
pnpm db:dev

# 4. Tạo bảng dữ liệu
pnpm prisma migrate deploy

# 5. Dữ liệu dev: kích hoạt chiến dịch (nhãn DEV), 3 tài khoản giả lập, đồng hồ giả lập 18/12/2026 09:00
pnpm db:seed

# 6. Chạy web
pnpm dev
```

Mở trình duyệt: **http://localhost:3000**

### Đăng ký / đăng nhập ở máy dev

- Cách thật: `/dang-ky` → nhập họ tên, email (bất kỳ, vd. `ban@example.test`), mật khẩu → mở `/dev#hop-thu` → bấm link xác thực trong thư.
- Cách nhanh để thử gameplay: `/auth/mock` (liên kết "Đăng nhập nhanh bằng tài khoản giả lập" trên trang đăng nhập; **không hỏi mật khẩu**, chỉ có ở development):

| Tài khoản | Ý nghĩa |
|---|---|
| `dev-alice`, `dev-bob` | Tài khoản đã xác thực, tạo từ 2025 (tài khoản cũ — không tính referral) |
| `dev-unverified` | Tài khoản chưa xác thực — không được chơi/nhận quà |
| "Tạo tài khoản mới" | Mô phỏng tài khoản mới tại thời điểm giả lập (dùng để thử referral) |

### Công cụ dev `/dev` (chỉ khi `DEV_TOOLS_ENABLED=true` ở development)

Giả lập thời gian sự kiện (mở các màn theo ngày, thử hết hạn), tạo tài khoản/referral giả lập, chỉnh tồn kho để thử trường hợp hết quà, reset dữ liệu thử nghiệm. Tất cả bị tắt và trả 404 trên production. Công cụ dev **không** có chức năng cộng điểm hay cấp quà trực tiếp.

### Tài khoản admin

`/admin` dùng tài khoản riêng (không dùng Portal), tạo bằng lệnh `pnpm admin:create` (xem hướng dẫn in ra khi chạy lệnh). Không có đăng ký admin công khai.

## Kiểm thử

```bash
pnpm lint            # kiểm tra code
pnpm typecheck       # kiểm tra kiểu TypeScript
pnpm test:unit       # unit test (engine, generator, xác suất, env)
pnpm test:integration  # cần `pnpm db:dev` đang chạy — test trên PostgreSQL thật, kể cả đồng thời
pnpm test            # unit + integration
pnpm exec playwright install chromium   # lần đầu: tải trình duyệt test
pnpm test:e2e        # Playwright: mobile 360/390 + desktop; dùng server :3000 đang chạy (hoặc tự chạy pnpm dev)
# Load test: chạy trên DB riêng dato_load + bản build production (xem TEST_REPORT.md mục Load test)
LOAD_BASE_URL=http://localhost:3100 DATABASE_URL=postgresql://dato:dato_dev_only@localhost:54329/dato_load pnpm load:test
pnpm build           # build production
```

Kết quả kiểm thử thực tế: [`TEST_REPORT.md`](TEST_REPORT.md).

## Cấu trúc thư mục

```
app/                 Trang (App Router) và API (app/api/*)
components/          Giao diện: game/, campaign/, ui/, brand/
lib/campaign/        ⭐ definition.ts — TOÀN BỘ thông số nghiệp vụ (điểm, mốc, quà, xác suất, ngày)
lib/game/            Engine puzzle, generator, solver (TypeScript thuần)
lib/services/        Nghiệp vụ server: lượt chơi, minigame, quà, referral, dashboard
lib/auth/            Tài khoản Game: mật khẩu (Argon2id), Google OIDC, token email, session
lib/email/           Gửi email (SMTP / hộp thư giả lập dev)
lib/security/        CSRF, rate limit, mã hóa/băm
lib/server/          Transaction, audit log, response chuẩn, đồng hồ
prisma/              Schema + migration (có ràng buộc SQL viết tay) + seed dev
scripts/             Script CLI (db dev, campaign:init, tạo admin, kho puzzle)
tests/               unit/, integration/, e2e/, load/
public/assets/       Logo/DATO/âm thanh chính thức (xem public/assets/README.md)
docs/                runbook.md, api.md
```

**Thông số nghiệp vụ** chỉ nằm trong `lib/campaign/definition.ts`. Không sửa khi chưa có phê duyệt của InterData.

**Tài nguyên thương hiệu**: đặt file vào `public/assets/brand/` theo [`public/assets/README.md`](public/assets/README.md).

## Biến môi trường

| Biến | Ví dụ / mặc định | Ghi chú |
|---|---|---|
| `APP_ENV` | `development` | `development` / `test` / `staging` / `production` |
| `APP_BASE_URL` | `http://localhost:3000` | Production: `https://noel.interdata.vn`. Không hardcode domain trong code |
| `DATABASE_URL` | `postgresql://dato:...@localhost:54329/dato_dev` | |
| `DB_POOL_MAX` | `20` | Số kết nối DB tối đa của app |
| `SESSION_SECRET` | chuỗi ngẫu nhiên ≥ 32 ký tự | **Secret** |
| `FRAUD_HASH_SECRET` | chuỗi ngẫu nhiên ≥ 32 ký tự | **Secret** — băm IP/User-Agent |
| `ALLOW_MOCK_AUTH` | `true` | Production bắt buộc `false` |
| `DEV_TOOLS_ENABLED` | `true` | Production bắt buộc `false` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | trống | Đăng nhập Google (secret là **Secret**). Trống = nút Google khóa |
| `EMAIL_TRANSPORT` | `none` (.env dev: `dev`) | `none` = không gửi mail; `dev` = hộp thư giả lập (chỉ dev/test); `smtp` khi có máy chủ gửi mail |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | trống / 587 / false | Gửi email xác thực & đặt lại mật khẩu |
| `CAPTCHA_PROVIDER`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | `none` | Production bắt buộc `turnstile` (mock chỉ dev/test) |
| `PORTAL_REGISTER_URL`, `SUPPORT_URL` | trống / support.interdata.vn | Link đăng ký Portal ở bước nhận quà Portal; link hỗ trợ |
| `BILLING_MODE` | `manual` | Hàng đợi đổi quà thủ công trong admin |
| `CAMPAIGN_SLUG` | `noel-2026` | |
| `CAMPAIGN_TIMEZONE` | `Asia/Ho_Chi_Minh` | |
| `TRUST_PROXY` | `false` | `true` khi chạy sau Traefik/Coolify để đọc IP thật |
| `ALLOW_INDEXING` | `false` | Chỉ bật sau khi chính thức ra mắt |

## Tài liệu khác

- [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md), [`PROGRESS.md`](PROGRESS.md), [`CHANGELOG.md`](CHANGELOG.md)
- [`OPEN_ISSUES.md`](OPEN_ISSUES.md) — vấn đề cần InterData quyết định
- [`PORTAL_INTEGRATION.md`](PORTAL_INTEGRATION.md) — Portal chỉ liên quan ở bước nhận quà (đối chiếu thủ công)
- [`DEPLOYMENT_COOLIFY.md`](DEPLOYMENT_COOLIFY.md), [`BACKUP_RESTORE.md`](BACKUP_RESTORE.md)
- [`docs/runbook.md`](docs/runbook.md), [`docs/api.md`](docs/api.md)


## Chạy thử "như thật" trên máy (không giả lập)
1. `pnpm db:dev`. Tạo database `dato_real` một lần, rồi chạy `DATABASE_URL=…/dato_real pnpm db:migrate && pnpm campaign:init`.
2. Tạo `.env.production.local`: `DATABASE_URL` trỏ `dato_real`, `ALLOW_MOCK_AUTH=false`, `DEV_TOOLS_ENABLED=false`, `EMAIL_TRANSPORT=none`, `CAPTCHA_PROVIDER=none`.
3. `pnpm build && pnpm start` → http://localhost:3000 (không còn dải DEVELOPMENT, /dev và đăng nhập nhanh trả 404).
4. Tạo admin trên `dato_real`, sau đó vào /admin → Chiến dịch → Phê duyệt → Kích hoạt. Người chơi vào được ngay sau khi kích hoạt (giờ mở trong `definition.ts`: 00:00 17/12/2026).

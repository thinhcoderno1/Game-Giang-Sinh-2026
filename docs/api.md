# API của web game

Đây là API **của ứng dụng game** (`app/api/*`), **không phải API Portal InterData**.

Quy ước response:
```json
{ "ok": true, "data": { } }
{ "ok": false, "error": { "code": "LEVEL_LOCKED_BY_DATE", "message": "Màn chơi này sẽ mở vào ngày 25/12/2026.", "retryable": false } }
```
- Mọi mutation (POST) yêu cầu: cookie session hợp lệ, **CSRF** (Origin/Referer trùng `APP_BASE_URL` + header `x-csrf-token` trùng cookie `dq_csrf` có chữ ký), `content-type: application/json` khi có body, Zod validation, rate limit (429 + `Retry-After`).
- Response cá nhân có `Cache-Control: no-store, private`. Không trả stack trace. Tài nguyên của người khác → `404 NOT_FOUND` (không xác nhận sự tồn tại).
- User ID không bao giờ lấy từ payload; luôn từ session.

## Người chơi

| Method | Path | Quyền | Mô tả | Mã lỗi chính |
|---|---|---|---|---|
| GET | `/api/health` | Public | App + DB health (Coolify/Docker) | 503 khi DB lỗi |
| GET | `/api/campaign/public` | Public | **V2:** CHỈ thời gian, trạng thái, 4 giải nổi bật. Không bảng quà/tồn kho/xác suất/dữ liệu cá nhân | — |
| GET | `/api/campaign/prizes` | Đăng nhập | Danh mục quà cuối gồm mã, tên, hạng và điều kiện sử dụng. Tỷ lệ trúng và tồn kho được xem tại `/admin/rewards` | AUTH_REQUIRED |
| GET | `/api/me` | Public | Trạng thái đăng nhập, tên hiển thị rút gọn | — |
| GET | `/api/game/dashboard` | Đăng nhập | Lượt chơi, bản đồ 8×3 của lượt đang mở, mốc (đã nhận theo tài khoản), referral, số quà, trạng thái xác minh, đã xem hướng dẫn. **Không tiêu lượt** | AUTH_REQUIRED |
| POST | `/api/me/onboarded` | Đã xác thực | Đánh dấu đã xem hướng dẫn cùng DATO (không tiêu lượt) | CSRF_FAILED |
| POST | `/api/runs/start` | Đã xác thực (+ email xác minh) | Dùng 1 lượt AVAILABLE — chỉ khi người chơi bấm; đã có lượt mở → trả lượt đó | NO_RUN_AVAILABLE, EMAIL_NOT_VERIFIED, CAMPAIGN_* |
| GET | `/api/runs/:runId` | Chủ lượt | Bản đồ lượt: 8 màn × 3 minigame, trạng thái LOCKED/AVAILABLE/IN_PROGRESS/COMPLETED, điểm, minigame tiếp theo | NOT_FOUND |
| GET | `/api/runs/:runId/levels/:level/:stage` | Chủ lượt | Minigame đã bắt đầu (board công khai + trạng thái đã lưu) hoặc tóm tắt nếu chưa bắt đầu | NOT_FOUND |
| POST | `/api/runs/:runId/levels/:level/:stage/start` | Chủ lượt | Sinh puzzle (seed CSPRNG riêng của lượt) nếu chưa có — idempotent | LEVEL_LOCKED_BY_ORDER, CHALLENGE_LOCKED, CAPTCHA_REQUIRED |
| POST | `/api/runs/:runId/levels/:level/:stage/progress` | Chủ lượt | Tự lưu `{ state, moves? }` hoặc chơi lại `{ reset: true }` (cùng puzzle, không tiêu lượt, không cấp điểm) | CHALLENGE_NOT_STARTED, INVALID_SUBMISSION |
| POST | `/api/runs/:runId/levels/:level/:stage/submit` | Chủ lượt | Nộp `{ state, moves? }` — server kiểm tra bằng luật engine. Đúng → +10 (1 lần), mốc mới, `levelCompleted`, `next`. Chưa đúng → `solved:false` + `feedback` trung tính | INVALID_SUBMISSION, CAPTCHA_REQUIRED, CAMPAIGN_* |
| GET / POST | `/api/captcha` | Đăng nhập | GET: nhà cung cấp CAPTCHA; POST `{ token }`: xác minh cho phiên (chỉ yêu cầu khi điểm rủi ro cao) | CAPTCHA_REQUIRED, RATE_LIMITED |
| GET | `/api/runs/:runId/treasure` | Chủ lượt | Điểm, số màn hoàn thành, điều kiện mở kho (240 điểm và 8 màn), trạng thái rà soát và phần quà đã nhận | NOT_FOUND |
| POST | `/api/runs/:runId/treasure/claim` | Chủ lượt, đã xác thực | Nhận quà cuối — server quyết định bằng CSPRNG; gọi lại trả đúng quà đã cấp | FINAL_NOT_ELIGIBLE, REVIEW_REQUIRED, CAMPAIGN_ENDED, CAMPAIGN_NOT_ACTIVE (cấu hình chưa duyệt) |
| GET | `/api/rewards` | Đăng nhập | Kho quà của tôi (AVAILABLE / REDEEMING / REDEEMED / EXPIRED / REVIEW) | — |
| POST | `/api/rewards/:id/redeem` | Chủ quà | Gửi yêu cầu sử dụng `{ orderRef?, note? }` vào hàng đợi admin | REWARD_EXPIRED, REWARD_NOT_REDEEMABLE, ORDER_NOT_ELIGIBLE (mã đơn đã dùng cho quà khác) |
| GET | `/api/referrals/me` | Đăng nhập | Mã mời, số hợp lệ/đang chờ/review, lượt đã kiếm, lịch sử (tên che bớt) | — |
| POST | `/api/auth/logout` | Đăng nhập | Hủy session | CSRF_FAILED |

## Xác thực & referral (route ngoài `/api`)

| Method | Path | Mô tả |
|---|---|---|
| GET | `/auth/start?returnTo=/game` | Tạo state/nonce/PKCE, chuyển sang Portal (hoặc trang mock ở dev) |
| GET | `/auth/callback?code&state` | Tiêu thụ state một lần, xác minh qua adapter, tạo session, ghi referral |
| GET | `/r/:code` | Lưu attribution first-touch (cookie ký), chuyển về trang chủ |

## Admin (RBAC riêng, cookie admin riêng)

Vai trò: **OWNER** (cấu hình/phê duyệt/tạm dừng), **OPERATOR** (review referral, xử lý đổi quà, gian lận), **ANALYST** (chỉ đọc, hạn chế PII). Mọi hành động ghi audit log với actor, thời gian, lý do.

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| POST | `/api/admin/login` | Public (rate limit chặt) | Đăng nhập admin (mật khẩu + TOTP nếu bật) |
| POST | `/api/admin/logout` | Admin | Đăng xuất |
| GET | `/api/admin/overview` | Admin | Tổng quan vận hành |
| GET | `/api/admin/rewards` | Admin | Quà đã cấp, tồn kho |
| GET | `/api/admin/export/:type` | Admin đọc | Xuất CSV (chống CSV formula injection) |
| POST | `/api/admin/campaign/:action` | OWNER | Phê duyệt/kích hoạt/tạm dừng/tiếp tục chiến dịch (có lý do) |
| POST | `/api/admin/players/:id/status` | OPERATOR+ | Đổi trạng thái tham gia (ACTIVE/REVIEW/BLOCKED) có lý do |
| POST | `/api/admin/referrals/:id/review` | OPERATOR+ | Duyệt/từ chối referral ở trạng thái REVIEW |
| POST | `/api/admin/fraud/:id/resolve` | OPERATOR+ | Đóng hồ sơ rà soát gian lận |
| POST | `/api/admin/redemptions/:id/resolve` | OPERATOR+ | Xử lý yêu cầu đổi quà (chuyển trạng thái hợp lệ, ghi mã đơn/ticket) |

Chi tiết tham số admin: xem mã nguồn `app/api/admin/*` (module admin đang hoàn thiện).

## Chỉ development (trả 404 khi `DEV_TOOLS_ENABLED=false` hoặc production)

| Method | Path | Mô tả |
|---|---|---|
| POST | `/api/dev/mock-login` | Chọn/tạo tài khoản Portal giả lập |
| POST | `/api/dev/tools` | Đồng hồ giả lập, referral giả lập, tồn kho thử nghiệm, lượt đủ điều kiện, **nhảy tới minigame (skipTo)**, reset — mọi điểm/quà đều đi qua service thật |
| GET | `/api/dev/solve?runId&level&stage` | Lời giải đã lưu của minigame của chính mình (để nghiệm thu nhanh; vẫn phải nộp qua submit) |

## Mã lỗi
`AUTH_REQUIRED`, `ACCOUNT_NOT_VERIFIED`, `ACCOUNT_BLOCKED`, `CAMPAIGN_NOT_STARTED`, `CAMPAIGN_ENDED`, `CAMPAIGN_PAUSED`, `CAMPAIGN_NOT_ACTIVE`, `NO_RUN_AVAILABLE`, `RUN_ALREADY_ACTIVE`, `LEVEL_LOCKED_BY_ORDER`, `CHALLENGE_NOT_STARTED`, `CHALLENGE_LOCKED`, `EMAIL_NOT_VERIFIED`, `PHONE_NOT_VERIFIED`, `CAPTCHA_REQUIRED`, `INVALID_PUZZLE_SOLUTION`, `INVALID_SUBMISSION`, `FINAL_NOT_ELIGIBLE`, `REVIEW_REQUIRED`, `REWARD_EXPIRED`, `REWARD_NOT_REDEEMABLE`, `ORDER_NOT_ELIGIBLE`, `RATE_LIMITED`, `INTEGRATION_UNAVAILABLE`, `NOT_FOUND`, `FORBIDDEN`, `CSRF_FAILED`, `VALIDATION_FAILED`, `CONFIG_LOCKED`, `CONFLICT`, `INTERNAL` (định nghĩa: `lib/server/errors.ts`).

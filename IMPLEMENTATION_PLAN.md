# IMPLEMENTATION PLAN — DATO Christmas Quest 2026

## ▶ V2.0 (16/12/2026) — THAY THẾ V1 ở mọi điểm mâu thuẫn

Nguồn: yêu cầu cập nhật V2.0 do người quản lý dự án gửi trong phiên làm việc (file đặc tả V2 riêng **chưa có trong repo** — OI-V2-01).

### V2.1 Rà soát mã nguồn V1 → loại bỏ / refactor
| Hạng mục V1 | Hành động V2 |
|---|---|
| Điểm danh (`lib/services/checkin.ts`, `/api/checkins`, `CheckinPanel`, bảng `checkins`, quà DAILY, điểm CHECKIN) | **Xóa hoàn toàn** (code, API, UI, bảng DB, enum) |
| Mở màn theo ngày (`isLevelOpenByDate`, `openLocalDate`, LEVEL_LOCKED_BY_DATE) | **Xóa** — chỉ còn khóa theo thứ tự |
| 1 màn = 1 puzzle xoay ô (`level_progress`, +20 điểm/màn) | Refactor → `challenge_progress` 8×3, +10/minigame, 4 engine |
| Ngưỡng 210 điểm (điểm danh + màn) | 240 điểm + đủ 24 minigame |
| Mốc quà theo lượt | Mốc quà **1 lần / tài khoản** (sourceKey = mã mốc) |
| Referral: vượt màn 1 (1 puzzle) | Vượt ĐỦ 3 minigame màn 1 + email xác minh + phân tích đồ thị/thiết bị |
| Tín hiệu gian lận đơn giản (IP+UA) | Hệ thống tín hiệu có trọng số (`risk_signals`), thiết bị (cookie ký), CAPTCHA có điều kiện, hàng đợi rà soát |
| Landing dài + API công khai trả bảng quà | Teaser ngắn; bảng quà chuyển sang API cần đăng nhập |
| Palette "concept", logo/DATO placeholder | Token từ interdata.vn (BRAND_TOKENS.md), logo + DATO chính thức |
| Âm thanh tổng hợp đơn giản | Nhạc nền Giáng sinh (giai điệu public domain, tự phối) + SFX đầy đủ, âm lượng riêng |

### V2.2 Các bước
| # | Bước | Trạng thái |
|---|---|---|
| 1–3 | Đọc yêu cầu V2, rà soát source, liệt kê phần loại bỏ | ✅ |
| 4–5 | Cập nhật CLAUDE.md, IMPLEMENTATION_PLAN.md | ✅ |
| 6 | Schema mới (migration `v2_init`, DB chưa từng deploy nên thay migration init) + nghiệp vụ (challenges, run-eval, rewards, referrals, dashboard) | ✅ |
| 7 | 4 engine + 24 minigame (`lib/game/engines`, ma trận trong `definition.ts`) | ✅ (chờ playtest độ khó) |
| 8 | Chống gian lận: xác minh email/SĐT từ claim Portal, rate limit, CAPTCHA có điều kiện, thiết bị, đồ thị referral, tín hiệu bot, cụm tài khoản, hàng đợi rà soát, audit | ✅ |
| 9–10 | Giao diện trước/sau đăng nhập + Design System × Giáng sinh | 🔄 |
| 11 | Âm thanh | ✅ (chưa nghe thử bằng tai người) |
| 12 | Kiểm thử toàn bộ | 🔄 |
| 13 | Docker + Coolify docs cập nhật V2 | 🔄 |

### V2.3 Ma trận 24 minigame — difficulty-v4 (nguồn: `lib/campaign/definition.ts`)
| Màn | Mức (hiển thị) | Minigame 1 | Minigame 2 | Minigame 3 |
|---|---|---|---|---|
| 1 | Rất dễ ("Dễ") | Sudoku mini 3×3 | Đèn 3×3 (1 chạm) | Nối mạch 4×4 (50% đoạn khóa sẵn) |
| 2 | Rất dễ ("Dễ") | Ảnh dữ liệu 5×5 | Đèn 3×3 (2 chạm) | Nối mạch 4×4 (35% khóa sẵn) |
| 3 | Rất dễ ("Dễ") | Sudoku mini 4×4 | Ảnh dữ liệu 5×5 | Nối mạch 5×5 (30% khóa sẵn) |
| 4 | Dễ ("Trung bình") | Đèn 3×3 (3 chạm) | Cân bằng bit 4×4 | Ảnh dữ liệu 6×6 |
| 5 | Dễ ("Trung bình") | Nối mạch 5×5 (20% khóa sẵn) | Sudoku mini 5×5 | Đèn 4×4 |
| 6 | Dễ ("Trung bình") | Ảnh dữ liệu 7×7 | Cân bằng bit 6×6 | Nối mạch 6×6 (15% khóa sẵn) |
| 7 | Khó ("Thử thách") | Ảnh dữ liệu 8×8 | Sắp xếp tải 4×4 | Nối mạch 7×7 |
| 8 | Rất khó ("Thử thách") | Đồng bộ 3 trạng thái 4×4 | Sắp xếp tải 5×5 | Nối mạch trong bóng tối 8×8 |

Thời gian mục tiêu từng màn là **giả thuyết** — phải playtest (OI-V2-02).

---

## (Lưu trữ) Kế hoạch V1

Nguồn chuẩn: `DATO_Christmas_Quest_2026_Vibe_Coding_Spec.md` (v1.0, 16/12/2026).
Ngày lập kế hoạch: 16/12/2026. Sự kiện dự kiến mở: 18/12/2026 00:00 GMT+7.

## 0. Hiện trạng khi bắt đầu
| Hạng mục | Trạng thái |
|---|---|
| Repository | Trống, chỉ có file đặc tả. Không có Git repo. |
| Thư mục `assets` (logo InterData, mascot DATO, âm thanh) | **Không có** → dùng placeholder có nhãn, chặn release |
| Node.js / pnpm | v24 / v10 — OK |
| Docker | **Không cài** → không build/kiểm tra được image trên máy này |
| PostgreSQL | Không cài → dùng `embedded-postgres` (PostgreSQL thật, chỉ dev/test) |
| Portal API/SSO | **Chưa có contract** → mock adapter + adapter OIDC chuẩn chưa kiểm thử |
| Billing/coupon API | Chưa có → hàng đợi đổi quà thủ công trong admin |

## 1. Blocker & rủi ro chính (chi tiết ở OPEN_ISSUES.md)
1. Portal auth thật chưa có → **không thể mở production** (theo đặc tả).
2. Thiếu logo/mascot chính thức → không release công khai.
3. Thời gian còn ~1,5 ngày trước 18/12 → khuyến nghị hoãn mở hoặc mở muộn khi đủ Go/No-Go.
4. Các mục `[CẦN INTERDATA XÁC NHẬN]`: điều kiện quà, mốc theo lượt/tài khoản, người chơi muộn, pháp lý khuyến mại.
5. Không có Docker trên máy dev → Docker build phải được kiểm tra trên máy có Docker/Coolify staging.

## 2. Kiến trúc
```
Browser ──► Next.js (App Router, route handlers) ──► Services (lib/*) ──► PostgreSQL (Prisma)
                 │                                      ├─ PortalAuthAdapter (mock | oidc)
                 │                                      ├─ Billing: hàng đợi thủ công (admin)
                 └─ Admin (RBAC riêng, mật khẩu + TOTP)  └─ Audit log append-only
```
- Puzzle engine thuần TS dùng chung; server sinh puzzle bằng seed CSPRNG, lưu bất biến, kiểm tra nghiệm bằng đồ thị (không so mảng đáp án).
- Điểm = ledger `point_events` (unique theo nguồn). Quà = `reward_grants` (unique theo nguồn). Tồn kho = `reward_inventory` có CHECK `remaining >= 0`, trừ bằng `UPDATE ... WHERE remaining > 0` trong transaction có khóa hàng.
- Đồng hồ: `getNow()` — production luôn giờ thật; development có thể giả lập.

## 3. Các phase
| Phase | Nội dung | Kiểm tra |
|---|---|---|
| 1 Foundation | Scaffold Next/TS/Tailwind/Prisma, env guard, schema + migration, campaign definition, time utils, session, CSRF, rate limit, auth adapter (mock + OIDC), design tokens | typecheck, unit test time/env |
| 2 Gameplay | Engine (mask/rotate/validator), generator + solver đo độ khó, 8 cấu hình màn, fallback pool, API level start/progress/submit | 100 puzzle/màn có nghiệm (GAME-08), validator cases |
| 3 Business | Check-in, ledger, milestone, run grants/start, final claim (draw có trần tồn kho), kho quà + đổi quà, referral + fraud signals | Integration test trên PostgreSQL thật, concurrency |
| 4 UI/UX | Landing, dashboard, gameplay board, treasure, rewards, invite, rules, privacy, animation, âm thanh tổng hợp (Web Audio) | Playwright mobile 360/390 + desktop |
| 5 Admin | Login + TOTP, overview, players, runs, referral review, inventory, redemptions queue, fraud, audit, CSV, pause | Integration + E2E |
| 6 Testing & Security | Acceptance tests mục 14, security review, load test local | TEST_REPORT.md |
| 7 Deployment prep | Dockerfile, compose, Coolify docs, backup/restore, checklist | build production |

## 4. Quyết định kỹ thuật đã chốt (có thể đảo ngược)
- Stack: Next.js 16.5, React 19, TS 5.9, Prisma 7.10 (driver adapter `pg`), Tailwind 4, Zod 4, Vitest 4, Playwright 1.66. Không dùng thư viện animation (CSS + SVG đủ, giảm bundle).
- Rate limit in-memory (1 instance). Nhiều instance → cần Redis (ghi trong OPEN_ISSUES).
- Âm thanh tổng hợp bằng Web Audio API (không dùng file có bản quyền).
- Mốc quà phát **theo lượt** (mặc định của đặc tả), có cấu hình `milestoneScope` để chuyển sang theo tài khoản nếu InterData duyệt **trước** khi mở.
- Tối đa 1 lượt chưa nhận quà cuối cùng lúc (partial unique index).

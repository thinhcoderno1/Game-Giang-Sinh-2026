# Hướng dẫn triển khai trên Coolify

> ⚠️ **CHƯA TRIỂN KHAI.** Không đẩy code lên Git, không sửa DNS, không tạo tài nguyên, không deploy khi chưa có phê duyệt của người quản lý dự án.
> ⚠️ Docker image **chưa được build thử** trên máy phát triển (không có Docker). Lần build đầu tiên phải làm trên **staging**.
> ⚠️ Production chỉ mở khi đạt checklist Go/No-Go (mục 14) — đặc biệt đăng nhập/xác minh bằng Google và Turnstile đã kiểm thử thật trên staging. SMTP là **tùy chọn**.
> Game dùng **tài khoản Game riêng** (email + mật khẩu hoặc Google). Không kết nối Portal InterData. Hướng dẫn lấy thông tin Google / SMTP / Turnstile: **mục 4A–4C**.

Có 2 cách chạy trên Coolify:
- **A. Dockerfile** (khuyến nghị): 1 Application dùng `Dockerfile` (target `runner`) + 1 PostgreSQL do Coolify quản lý + chạy migration bằng image target `migrator`.
- **B. Docker Compose**: dùng `compose.coolify.yaml` (app + db + migrate trong một stack).

## 1. Đưa source code lên Git repository
1. Tạo repository **private** (GitHub/GitLab/Gitea nội bộ InterData).
2. Kiểm tra `.gitignore` đã loại `.env`, `.data/`, `node_modules/`. **Không commit file `.env`.**
3. Push nhánh `main`. (Việc này do người được phân quyền thực hiện sau khi duyệt.)

## 2. Tạo Project và Application
1. Coolify → **Projects → New Project** → tên `dato-christmas-quest-2026`; tạo 2 environment: `staging`, `production`.
2. Trong environment → **New Resource → Application → Private Repository** → chọn repo, nhánh `main`.
3. Build Pack: **Dockerfile** (cách A) hoặc **Docker Compose** với file `compose.coolify.yaml` (cách B).

## 3. Cấu hình PostgreSQL
- Cách A: **New Resource → Database → PostgreSQL 17**, cùng project/environment. Bật **persistent volume** (mặc định của Coolify). **Không** bật "Make it publicly available" — DB không được mở ra Internet.
- Ghi lại connection string **internal** (dạng `postgresql://user:pass@<service-name>:5432/dbname`) → dùng làm `DATABASE_URL`.
- Cách B: service `db` trong `compose.coolify.yaml` đã có volume `dato_pg_data`, không mở cổng.
- Dữ liệu DB **không** nằm trong container ứng dụng.

## 4. Biến môi trường (Application → Environment Variables)

Sinh secret (chạy trên máy bất kỳ có Node):
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

| Biến | Production | Ghi chú |
|---|---|---|
| `APP_ENV` | `production` (staging: `staging`) | |
| `APP_BASE_URL` | `https://noel.interdata.vn` | Bắt buộc HTTPS |
| `DATABASE_URL` | connection string internal | **Secret** |
| `DB_POOL_MAX` | `20` | Tổng ≤ `max_connections` của PostgreSQL |
| `SESSION_SECRET` | chuỗi ngẫu nhiên 64 ký tự | **Secret**, khác staging |
| `FRAUD_HASH_SECRET` | chuỗi ngẫu nhiên 64 ký tự | **Secret**, khác SESSION_SECRET |
| `ALLOW_MOCK_AUTH` | `false` | Bắt buộc |
| `DEV_TOOLS_ENABLED` | `false` | Bắt buộc |
| `GOOGLE_CLIENT_ID` | từ Google Cloud (mục 4A) | Để trống cả 2 biến Google = nút "Tiếp tục với Google" tự khóa |
| `GOOGLE_CLIENT_SECRET` | từ Google Cloud (mục 4A) | **Secret** |
| `GOOGLE_REDIRECT_URI` | (để trống) | Mặc định `APP_BASE_URL` + `/auth/google/callback` |
| `EMAIL_TRANSPORT` | `none` (chưa có SMTP) hoặc `smtp` | `none`: không gửi mail — quên mật khẩu qua hỗ trợ (admin tạo link), xác minh chỉ bằng Google. Production cần Google HOẶC SMTP. `dev` bị chặn ngoài dev/test |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | theo nhà cung cấp mail (mục 4B) | 587 + `false` (STARTTLS) hoặc 465 + `true` (SSL) |
| `SMTP_USER`, `SMTP_PASSWORD` | tài khoản gửi mail | **Secret** (mật khẩu) |
| `EMAIL_FROM` | `InterData <christmasdeals@interdeals.vn>` | Domain gửi phải có SPF/DKIM |
| `CAPTCHA_PROVIDER` | `turnstile` (bắt buộc ở production) | |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | từ Cloudflare (mục 4C) | Secret key là **Secret**. CSP tự mở tới challenges.cloudflare.com khi bật |
| `PORTAL_REGISTER_URL` | link đăng ký Portal InterData | Chỉ hiện ở bước nhận quà cấp vào Portal |
| `SUPPORT_URL` | link hỗ trợ | |
| `BILLING_MODE` | `manual` | |
| `CAMPAIGN_SLUG` | `noel-2026` | |
| `CAMPAIGN_TIMEZONE` | `Asia/Ho_Chi_Minh` | |
| `TRUST_PROXY` | `true` | App chạy sau Traefik của Coolify → đọc IP thật từ `X-Forwarded-For` |
| `ALLOW_INDEXING` | `true` trên production | Cho phép bot tìm kiếm và AI thu thập trang chủ, thể lệ và quyền riêng tư. Đặt `false` khi cần tắt. |
| `POSTGRES_PASSWORD` (chỉ cách B) | chuỗi ngẫu nhiên | **Secret** |

Nếu cấu hình sai (mock auth, dev tools, thiếu Turnstile, thiếu cả Google lẫn SMTP, Google chỉ có 1 trong 2 biến, secret mẫu, URL http, thiếu logo/DATO), container **tự thoát** và log ghi rõ lý do — đây là hành vi mong muốn.

## 4A. Google OAuth — từng bước
1. Vào https://console.cloud.google.com → chọn/tạo project (vd. `interdata-noel-2026`).
2. **APIs & Services → OAuth consent screen** (Google Auth Platform → Branding):
   - User type: **External**.
   - App name: `InterData Noel 2026`; support email; logo (tùy chọn — có logo thì Google cần duyệt).
   - Authorized domains: `interdata.vn`.
   - Links: trang chủ `https://noel.interdata.vn`, chính sách `https://noel.interdata.vn/privacy`, điều khoản `https://noel.interdata.vn/rules`.
3. **Data access / Scopes**: chỉ thêm `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` (không cần Google duyệt bảo mật).
4. **Audience**: bấm **Publish app** (chuyển "In production"). Khi còn "Testing", chỉ test user được đăng nhập.
5. **Credentials → Create credentials → OAuth client ID** → loại **Web application**:
   - Authorized JavaScript origins: `https://noel.interdata.vn` (staging thêm domain staging).
   - Authorized redirect URIs: `https://noel.interdata.vn/auth/google/callback` (phải **trùng tuyệt đối**, kể cả https và không có `/` cuối). Máy dev: `http://localhost:3000/auth/google/callback`.
6. Sao chép **Client ID** → `GOOGLE_CLIENT_ID`; **Client secret** → `GOOGLE_CLIENT_SECRET` (đánh dấu Secret trên Coolify, không gửi qua chat/email, không commit).
7. Redeploy. Thử đăng nhập với tài khoản đã liên kết và với một email Google chưa có tài khoản. Email chưa có tài khoản được đưa về trang đăng ký bằng email và mật khẩu. Khi dùng Google với email trùng tài khoản Game đã xác minh mà chưa liên kết, hệ thống yêu cầu xác nhận bằng mật khẩu. Nếu hủy đăng nhập Google, ứng dụng đưa người dùng về trang đăng nhập và hiển thị thông báo.

Game dùng Authorization Code + PKCE (S256) + state + nonce, kiểm tra chữ ký id_token qua JWKS của Google. Không lưu access token / refresh token của Google.

## 4B. SMTP gửi email — TÙY CHỌN, từng bước

> Không có SMTP vẫn chạy được: để `EMAIL_TRANSPORT=none`. Khi đó "Quên mật khẩu" hướng dẫn khách liên hệ hỗ trợ; nhân sự mở Admin → Người chơi → chi tiết → **Tạo link đặt lại mật khẩu** (dùng 1 lần, hạn 24 giờ) và gửi cho khách sau khi xác minh đúng chủ tài khoản. Khi có SMTP, làm các bước dưới đây là tự động trở lại.

> **Đang dùng: Maileroo** — `SMTP_HOST=smtp.maileroo.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER=christmasdeals@interdeals.vn`, `EMAIL_FROM=InterData <christmasdeals@interdeals.vn>`; `SMTP_PASSWORD` đặt trong Coolify dạng **Secret**. Kiểm tra trước khi mở: `pnpm email:test --to <email>`. Để giảm vào Spam: domain interdeals.vn cần đủ SPF + DKIM (Maileroo → Domains) và nên thêm DMARC (`_dmarc` TXT `v=DMARC1; p=none`); bản ghi CNAME trên Cloudflare để **DNS only**.

1. Chọn dịch vụ gửi mail giao dịch (mail server nội bộ InterData, Google Workspace SMTP relay, Amazon SES, SendGrid, Mailgun…). Không dùng Gmail cá nhân.
2. Tạo tài khoản/API key gửi mail; lấy host, cổng, user, mật khẩu.
   - Cổng **587** → `SMTP_PORT=587`, `SMTP_SECURE=false` (STARTTLS, game bắt buộc nâng cấp TLS).
   - Cổng **465** → `SMTP_PORT=465`, `SMTP_SECURE=true`.
3. DNS cho domain gửi (do quản trị DNS thực hiện, cần phê duyệt): **SPF** (TXT `v=spf1 include:<nhà cung cấp> ~all`), **DKIM** (bản ghi nhà cung cấp đưa), **DMARC** (`_dmarc` TXT `v=DMARC1; p=none; rua=mailto:...`).
4. Đặt `EMAIL_TRANSPORT=smtp` và các biến SMTP + `EMAIL_FROM` trên Coolify → Redeploy.
5. Kiểm thử: đăng ký tài khoản bằng email thật → nhận thư "Xác thực email" (kiểm tra cả thư mục Spam) → bấm link → vào game. Thử "Quên mật khẩu".

Thư gửi: xác thực email (hạn 24 giờ), đặt lại mật khẩu (hạn 30 phút). Link dùng một lần; máy chủ chỉ lưu giá trị băm SHA-256 của token. Log không ghi link/token/mật khẩu.

## 4C. Cloudflare Turnstile
1. https://dash.cloudflare.com → **Turnstile → Add widget**: tên `InterData Noel`, hostname `noel.interdata.vn` (+ staging), Widget mode **Managed**.
2. Sao chép **Site key** → `TURNSTILE_SITE_KEY`, **Secret key** → `TURNSTILE_SECRET_KEY` (Secret); đặt `CAPTCHA_PROVIDER=turnstile`.
3. Turnstile hiện ở: đăng ký, quên mật khẩu, gửi lại email xác thực, đăng nhập sau 3 lần sai, và trong game khi có tín hiệu rủi ro. Không có công cụ nào chống bot tuyệt đối.

## 5. Cấu hình Docker build
- Cách A: Dockerfile location `/Dockerfile`, **Docker Build Stage Target** = `runner`. Port expose: `3000`.
- Health check: path `/api/health`, port `3000` (Dockerfile cũng có `HEALTHCHECK`).
- **Số instance: 1.** Rate limit hiện lưu trong bộ nhớ tiến trình — chạy nhiều instance cần bổ sung Redis (OPEN_ISSUES OI-10).
- Build cần Internet (tải package npm và font Google lúc build). Không cần secret lúc build.

## 6. Cấu hình domain
- Application → **Domains**: `https://noel.interdata.vn`.
- Đổi sang `giangsinh.interdata.vn` chỉ cần: sửa domain trên Coolify, `APP_BASE_URL`, thêm redirect URI mới ở Google Cloud và hostname mới ở Turnstile. **Không sửa code.**

## 7. Cấu hình DNS (do quản trị DNS InterData thực hiện — agent không tự sửa)
- Bản ghi `A`: `noel` → IP máy chủ Coolify (hoặc `CNAME` tới hostname máy chủ).
- (Tùy chọn) `giangsinh` tương tự. TTL 300 trong giai đoạn triển khai.
- Kiểm tra: `nslookup noel.interdata.vn` trả đúng IP.

## 8. Cấu hình HTTPS
- Coolify tự cấp chứng chỉ **Let's Encrypt** khi domain bắt đầu bằng `https://` và DNS đã trỏ đúng. Cổng 80/443 phải mở trên máy chủ.
- Kiểm tra trình duyệt hiện ổ khóa; header `Strict-Transport-Security` có trong response.

## 9. Chạy migration (trước mỗi lần deploy có thay đổi DB)
Migration **chỉ thêm**, không xóa dữ liệu. Seed dev **không bao giờ** chạy trên production (script seed tự từ chối khi `APP_ENV=production`).

- Cách A: tạo thêm một Application (hoặc Scheduled/one-off task) từ cùng repo với Build Stage Target = `migrator`, cùng `DATABASE_URL`, `APP_ENV=production`. Lệnh mặc định chạy `scripts/docker-migrate.sh`:
  1. `prisma migrate deploy`
  2. `pnpm campaign:init` — tạo chiến dịch ở trạng thái **DRAFT** + định nghĩa quà + tồn kho **nếu chưa có**; không sửa chiến dịch đang chạy.
- Cách B: service `migrate` chạy tự động trước `app`.
- **Backup DB trước khi migrate** (mục 12).

### Tạo tài khoản admin
Container `app` không có công cụ dòng lệnh; container `migrate` chạy xong là tắt — nên admin OWNER đầu tiên được tạo **tự động lúc deploy**:
1. Thêm biến cho service `migrate` (cách B) hoặc Application migrator (cách A): `ADMIN_BOOTSTRAP_USERNAME` (vd. `thinh`) và `ADMIN_PASSWORD` (**Secret**, ≥ 12 ký tự, mật khẩu mạnh).
2. Deploy. Log migrate in `Tạo admin OWNER … nếu chưa có` → `Đã tạo admin`. Mật khẩu KHÔNG in ra log (thiếu ADMIN_PASSWORD thì bỏ qua, không tự sinh).
3. Đăng nhập `https://<tên-miền>/admin/login`.
4. Sau khi đăng nhập được: **xóa** `ADMIN_PASSWORD` khỏi biến môi trường Coolify (các lần deploy sau tự bỏ qua vì tài khoản đã tồn tại; không bao giờ đổi mật khẩu tài khoản cũ).

Admin khác (OPERATOR/ANALYST) hoặc có TOTP: chạy `pnpm admin:create --username … --role … [--totp]` từ một container migrator đang chạy, hoặc từ máy có kết nối DB nội bộ. Không có trang đăng ký admin công khai.

### Mở chiến dịch
1. Chiến dịch sau `campaign:init` ở trạng thái **DRAFT** — người chơi chưa thể nhận lượt/điểm/quà.
2. Admin vai trò **Owner** phê duyệt cấu hình (chỉ sau khi InterData duyệt thể lệ/ngân sách/pháp lý) → **APPROVED** → **ACTIVE**.
3. Sau khi ACTIVE, thông số ảnh hưởng thể lệ (xác suất, số suất, điểm) không sửa được qua UI.

## 10. Kiểm tra health check
```bash
curl -s https://noel.interdata.vn/api/health
# {"status":"ok","db":"ok",...}
```
Trạng thái `503 degraded` = app chạy nhưng không kết nối được DB.

## 11. Smoke test sau deployment
- [ ] `/api/health` = ok; log không có cảnh báo mock auth.
- [ ] Trang chủ hiển thị logo/DATO chính thức (không còn nhãn PLACEHOLDER), countdown đúng giờ Việt Nam.
- [ ] `/dev`, `/auth/mock`, `/api/dev/*` trả 404.
- [ ] Đăng ký bằng email thật → nhận email xác thực → vào `/game`; trước khi xác thực bị chuyển về `/xac-thuc-email`.
- [ ] Đăng nhập Google (tài khoản mới + tài khoản đã có); quên mật khẩu → nhận thư → đặt lại.
- [ ] `/admin` yêu cầu đăng nhập admin; user thường không vào được.
- [ ] `/robots.txt` đúng chế độ index; trang `/game` có header `X-Robots-Tag: noindex`.
- [ ] Response có header CSP, HSTS, X-Frame-Options.
- [ ] Trước giờ mở: bắt đầu lượt trả "chưa bắt đầu". **Không** thử nhận quà thật trên production.

## 12. Backup database
Xem [`BACKUP_RESTORE.md`](BACKUP_RESTORE.md). Tóm tắt: bật **Scheduled Backups** của Coolify cho PostgreSQL (khuyến nghị mỗi giờ trong thời gian sự kiện), lưu ra S3/MinIO ngoài máy chủ, thử restore trên staging trước ngày mở.

## 13. Rollback khi gặp sự cố
1. **Tạm dừng chương trình** trong admin (Pause + thông báo công khai) nếu sự cố ảnh hưởng điểm/quà.
2. Rollback **ứng dụng**: Coolify → Deployments → chọn bản deploy trước → **Redeploy**. Image cũ vẫn dùng được với DB vì migration chỉ thêm (additive).
3. **Không rollback/restore database** để "sửa" kết quả — sẽ làm mất quà/điểm đã cấp hợp lệ và lệch tồn kho. Chỉ restore DB khi mất dữ liệu thật, theo quy trình đối soát ở BACKUP_RESTORE.md, có phê duyệt.
4. Ghi nhận sự cố theo [`docs/runbook.md`](docs/runbook.md).

## 14. Go/No-Go trước khi mở (§15 đặc tả)
- [ ] Google OAuth (đăng nhập + xác minh tài khoản), Turnstile hoạt động thật trên staging; SMTP (nếu dùng) + SPF/DKIM; referral chạy đủ vòng (đăng ký qua link mời → xác thực → xong màn 1).
- [ ] Quy trình đối chiếu thủ công quà cấp vào Portal có người phụ trách (OPEN_ISSUES OI-A-06).
- [ ] Billing thật hoặc quy trình đổi quà thủ công được duyệt, có nhân sự + SLA.
- [ ] SKU, tỷ lệ, số suất, điều kiện, thời hạn, ngân sách, thể lệ đã phê duyệt.
- [ ] Test đồng thời không có lỗi phát trùng; load test trên máy chủ thật đạt yêu cầu.
- [ ] Playtest 8 màn, QA mobile đạt.
- [ ] Admin RBAC, audit, monitoring, backup + restore đã thử.
- [ ] Logo/DATO chính thức, chính sách quyền riêng tư, kênh hỗ trợ công khai.
- [ ] Đã kiểm tra nghĩa vụ pháp lý/thủ tục khuyến mại.
- [ ] Người chịu trách nhiệm InterData phê duyệt mở chiến dịch.

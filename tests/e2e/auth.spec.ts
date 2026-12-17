import { expect, test, type Page } from '@playwright/test';
import { devMailLink, devTool, mockLoginNew, noHorizontalOverflow, uniqueEmail } from './helpers';

/**
 * Tài khoản Game độc lập (email + mật khẩu). Chạy trên dev server: EMAIL_TRANSPORT=dev (đọc thư ở /dev),
 * CAPTCHA mock (ô "Tôi không phải máy") hoặc none tùy .env. Google OAuth thật không chạy được trong E2E
 * (cần Google credentials) — logic liên kết được kiểm ở tests/integration/auth.test.ts.
 */
const PW = 'Giáng sinh an lành 2026';

async function prepare(page: Page): Promise<void> {
  await page.goto('/');
  await devTool(page, { action: 'clock', fixedNow: '2026-12-18T09:00:00+07:00' });
  await devTool(page, { action: 'campaignState', state: 'ACTIVE' });
  await page.request.post('/api/auth/logout', { headers: { 'x-csrf-token': (await page.context().cookies()).find((c) => c.name === 'dq_csrf')?.value ?? '', origin: new URL(page.url()).origin } });
}

async function tickCaptcha(page: Page): Promise<void> {
  const box = page.getByRole('checkbox', { name: 'Tôi không phải máy' });
  if (await box.count()) await box.check();
}

async function registerViaUi(page: Page, email: string, name = 'Nguyễn Văn Bình'): Promise<void> {
  await page.goto('/dang-ky');
  await page.getByLabel('Họ và tên').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(PW);
  await page.getByLabel('Nhập lại mật khẩu').fill(PW);
  await page.getByRole('checkbox', { name: /Tôi đồng ý/ }).check();
  await tickCaptcha(page);
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await page.waitForURL((u) => u.pathname === '/game'); // không cần xác thực email — vào chơi ngay
}

test('Đăng ký: lỗi hiển thị ngay dưới ô (trống, email sai, mật khẩu ngắn, nhập lại không khớp); không tràn ngang', async ({ page }) => {
  await page.goto('/dang-ky');
  await noHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByText('Vui lòng nhập họ và tên.')).toBeVisible();
  await page.getByLabel('Email').fill('khong-phai-email');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('123');
  await page.getByLabel('Nhập lại mật khẩu').fill('456');
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByText('Email không đúng định dạng.')).toBeVisible();
  await expect(page.getByText('Mật khẩu tối thiểu 8 ký tự.')).toBeVisible();
  await page.getByLabel('Mật khẩu', { exact: true }).fill(PW);
  await page.getByLabel('Nhập lại mật khẩu').fill(PW + '!');
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByText('Mật khẩu nhập lại không khớp.')).toBeVisible();
  // Hiện/ẩn mật khẩu
  const pw = page.getByLabel('Mật khẩu', { exact: true });
  await expect(pw).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Hiện mật khẩu' }).first().click();
  await expect(pw).toHaveAttribute('type', 'text');
  await expect(pw).toHaveAttribute('autocomplete', 'new-password');
  // Chuyển Đăng ký ↔ Đăng nhập không tải lại trang
  await page.getByRole('navigation', { name: /Chọn đăng nhập/ }).getByRole('link', { name: 'Đăng nhập' }).click();
  await page.waitForURL('**/dang-nhap');
  await expect(page.getByRole('heading', { name: 'Chào mừng trở lại!' })).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveAttribute('autocomplete', 'username');
});

test('Đăng ký → vào chơi ngay (không xác thực email); nhận quà cần xác minh tài khoản; xác minh qua link (dev mail); email trùng bị báo lỗi', async ({ page }) => {
  await prepare(page);
  const email = uniqueEmail('dangky');
  await registerViaUi(page, email, 'Trần Thị Ánh Tuyết');
  await expect(page.getByRole('dialog', { name: 'Hướng dẫn cùng DATO' })).toBeVisible();
  await skipIfOnboarding(page);
  // Chơi được: API game mở; nhắc xác minh để nhận quà
  expect((await page.request.get('/api/game/dashboard')).status()).toBe(200);
  expect((await page.request.get('/api/campaign/prizes')).status()).toBe(200);
  await expect(page.getByText('Xác minh tài khoản để nhận quà và để lượt mời bạn bè được tính')).toBeVisible();
  const me = (await (await page.request.get('/api/me')).json()) as { data: { verified: boolean; identityVerified: boolean } };
  expect(me.data).toMatchObject({ verified: true, identityVerified: false });

  // Trang xác minh: Google (chính) + link email (vì máy dev có hộp thư giả lập)
  await page.getByRole('link', { name: 'Xác minh ngay' }).click();
  await page.waitForURL(/\/xac-thuc-email\?returnTo=%2Fgame/);
  await expect(page.getByRole('heading', { name: 'Xác minh tài khoản' })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Nhận link xác minh qua email' }).click();
  await tickCaptcha(page);
  const send = page.getByRole('button', { name: 'Nhận link xác minh qua email' });
  if (await send.isVisible() && (await send.isEnabled())) await send.click();
  await expect(page.getByText('Đã gửi link xác minh.', { exact: false })).toBeVisible();

  const link = await devMailLink(page, email, '/xac-thuc-email/xac-nhan');
  await page.goto(link);
  await page.waitForURL((u) => u.pathname === '/game');
  await expect(page.getByText('Xác minh tài khoản để nhận quà')).toHaveCount(0);
  expect(((await (await page.request.get('/api/me')).json()) as { data: { identityVerified: boolean } }).data.identityVerified).toBe(true);

  // Đăng ký lại cùng email (khác hoa/thường) → báo lỗi ngay dưới ô email
  await page.request.post('/api/auth/logout', { headers: { 'x-csrf-token': (await page.context().cookies()).find((c) => c.name === 'dq_csrf')?.value ?? '', origin: new URL(page.url()).origin } });
  // Link đã dùng → không dùng lại được
  await page.goto(link);
  await page.waitForURL(/\/dang-nhap\?thongbao=lien-ket/);

  await page.goto('/dang-ky');
  await page.getByLabel('Họ và tên').fill('Người Khác');
  await page.getByLabel('Email').fill(email.toUpperCase());
  await page.getByLabel('Mật khẩu', { exact: true }).fill(PW);
  await page.getByLabel('Nhập lại mật khẩu').fill(PW);
  await page.getByRole('checkbox', { name: /Tôi đồng ý/ }).check();
  await tickCaptcha(page);
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByText(/Email này đã được đăng ký/)).toBeVisible();
});

test('Đăng nhập email/mật khẩu: sai → thông báo chung; đúng → quay lại trang đang xem; giữ phiên khi tải lại; đăng xuất', async ({ page }) => {
  await prepare(page);
  const email = uniqueEmail('dangnhap');
  await registerViaUi(page, email);
  await page.request.post('/api/auth/logout', { headers: { 'x-csrf-token': (await page.context().cookies()).find((c) => c.name === 'dq_csrf')?.value ?? '', origin: new URL(page.url()).origin } });

  // Trang cần đăng nhập → chuyển tới đăng nhập kèm returnTo
  await page.goto('/rewards');
  await page.waitForURL(/\/dang-nhap\?returnTo=%2Frewards/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('mat khau sai roi');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByText('Email hoặc mật khẩu không đúng.')).toBeVisible();
  await page.getByLabel('Mật khẩu', { exact: true }).fill(PW);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL((u) => u.pathname === '/rewards');
  await expect(page.getByRole('heading', { name: 'Quà của tôi' })).toBeVisible();

  // Duy trì phiên khi tải lại; cookie phiên HttpOnly + SameSite=Lax
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Quà của tôi' })).toBeVisible();
  const session = (await page.context().cookies()).find((c) => c.name === 'dq_session');
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe('Lax');
  expect(session?.expires).toBeGreaterThan(Date.now() / 1000 + 20 * 86400); // "Ghi nhớ đăng nhập" (mặc định bật)

  // Đăng xuất → không còn truy cập trang cá nhân
  await page.goto('/game');
  await skipIfOnboarding(page);
  await page.getByRole('button', { name: 'Đăng xuất' }).first().click();
  await page.waitForURL((u) => !u.pathname.startsWith('/game'));
  await page.goto('/game');
  await page.waitForURL(/\/dang-nhap/);
  expect((await page.request.get('/api/game/dashboard')).status()).toBe(401);
});

async function skipIfOnboarding(page: Page): Promise<void> {
  const d = page.getByRole('dialog', { name: 'Hướng dẫn cùng DATO' });
  if (await d.isVisible().catch(() => false)) await page.getByRole('button', { name: 'Bỏ qua hướng dẫn' }).click();
}

test('Không ghi nhớ đăng nhập → cookie phiên trình duyệt (không có hạn cố định)', async ({ page }) => {
  await prepare(page);
  const email = uniqueEmail('nhonho');
  await registerViaUi(page, email);
  await page.request.post('/api/auth/logout', { headers: { 'x-csrf-token': (await page.context().cookies()).find((c) => c.name === 'dq_csrf')?.value ?? '', origin: new URL(page.url()).origin } });
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(PW);
  await page.getByRole('checkbox', { name: 'Ghi nhớ đăng nhập' }).uncheck();
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL((u) => u.pathname === '/game');
  const session = (await page.context().cookies()).find((c) => c.name === 'dq_session');
  expect(session?.expires).toBe(-1);
});

test('Quên mật khẩu → link email → đặt mật khẩu mới → đăng nhập bằng mật khẩu mới; link dùng 1 lần', async ({ page }) => {
  await prepare(page);
  const email = uniqueEmail('quenmk');
  await registerViaUi(page, email);
  await page.request.post('/api/auth/logout', { headers: { 'x-csrf-token': (await page.context().cookies()).find((c) => c.name === 'dq_csrf')?.value ?? '', origin: new URL(page.url()).origin } });

  await page.goto('/dang-nhap');
  await page.getByRole('link', { name: 'Quên mật khẩu?' }).click();
  await page.waitForURL('**/quen-mat-khau');
  await page.getByLabel('Email đã đăng ký').fill(email);
  await tickCaptcha(page);
  await page.getByRole('button', { name: 'Gửi liên kết đặt lại mật khẩu' }).click();
  await expect(page.getByText(/Nếu email này đã đăng ký/)).toBeVisible();

  // Email không tồn tại → CÙNG thông báo (không tiết lộ)
  await page.goto('/quen-mat-khau');
  await page.getByLabel('Email đã đăng ký').fill(uniqueEmail('khongco'));
  await tickCaptcha(page);
  await page.getByRole('button', { name: 'Gửi liên kết đặt lại mật khẩu' }).click();
  await expect(page.getByText(/Nếu email này đã đăng ký/)).toBeVisible();

  await expect.poll(async () => devMailLink(page, email, '/dat-lai-mat-khau').catch(() => ''), { timeout: 15_000 }).toContain('/dat-lai-mat-khau');
  const link = await devMailLink(page, email, '/dat-lai-mat-khau');
  await page.goto(link);
  const NEW = 'Mật khẩu mới của tôi 2026';
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill(NEW);
  await page.getByLabel('Nhập lại mật khẩu mới').fill(NEW + 'x');
  await page.getByRole('button', { name: 'Đặt lại mật khẩu' }).click();
  await expect(page.getByText('Mật khẩu nhập lại không khớp.')).toBeVisible();
  await page.getByLabel('Nhập lại mật khẩu mới').fill(NEW);
  await page.getByRole('button', { name: 'Đặt lại mật khẩu' }).click();
  await page.waitForURL(/\/dang-nhap\?thongbao=dat-lai-mat-khau/);
  await expect(page.getByText('Đặt lại mật khẩu thành công.', { exact: false })).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(NEW);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL((u) => u.pathname === '/game');
  // Nhận thư đặt lại = sở hữu email → tài khoản được coi là đã xác minh
  expect(((await (await page.request.get('/api/me')).json()) as { data: { identityVerified: boolean } }).data.identityVerified).toBe(true);
  await page.goto(link);
  await expect(page.getByText(/không hợp lệ, đã hết hạn hoặc đã được sử dụng/)).toBeVisible();
});

test('Referral link → đăng ký thủ công: ghi nhận lời mời ở trạng thái chờ (chưa xác minh), chưa cộng thưởng', async ({ page, browser }) => {
  await prepare(page);
  await mockLoginNew(page, 'Người mời E2E');
  await skipIfOnboarding(page);
  const me = await page.request.get('/api/referrals/me');
  const code = ((await me.json()) as { data: { code: string } }).data.code;
  const before = ((await me.json()) as { data: { pending: number; qualified: number } }).data;

  const ctx = await browser.newContext();
  const guest = await ctx.newPage();
  await guest.goto(`/r/${code}`);
  await guest.waitForURL(/invited=1/);
  const email = uniqueEmail('duocmoi');
  await registerViaUi(guest, email, 'Bạn Được Mời');
  expect(guest.url()).toContain('/game');
  await ctx.close();

  const after = ((await (await page.request.get('/api/referrals/me')).json()) as { data: { pending: number; qualified: number; extraRunsEarned: number } }).data;
  expect(after.pending).toBe(before.pending + 1);
  expect(after.qualified).toBe(before.qualified);
  expect(after.extraRunsEarned).toBe(0);
});

test('Nhận quà cấp vào Portal: bắt buộc email Portal, trạng thái "Chờ xác minh"', async ({ page }) => {
  await prepare(page);
  await mockLoginNew(page, 'Người nhận quà Portal');
  await skipIfOnboarding(page);
  // Lượt đủ 240 điểm → dev forcedClaim đi qua claimFinal thật → trúng "VPS Gold FREE 3 tháng" (cấp vào Portal)
  await devTool(page, { action: 'eligibleRun' });
  const runId = ((await (await page.request.get('/api/game/dashboard')).json()) as { data: { currentRun: { runId: string } } }).data.currentRun.runId;
  // Giải tức thì 24 minigame → điểm rủi ro cao → hệ thống hỏi CAPTCHA (đúng thiết kế): qua CAPTCHA giả lập như khi tích ô "Tôi không phải máy"
  const csrf = (await page.context().cookies()).find((c) => c.name === 'dq_csrf')?.value ?? '';
  const cap = await page.request.post('/api/captcha', { data: { token: 'mock-pass' }, headers: { 'x-csrf-token': csrf, origin: new URL(page.url()).origin } });
  expect(cap.ok(), await cap.text()).toBeTruthy();
  // Quà có 2 suất: các lần chạy trước (viewport khác) có thể đã nhận hết → đặt lại tồn kho DEV trước khi thử
  await devTool(page, { action: 'inventory', code: 'FREE_VPS_GOLD', remaining: 2 });
  await devTool(page, { action: 'forcedClaim', runId, code: 'FREE_VPS_GOLD' });
  await page.goto('/rewards');
  // Quà mốc là voucher dùng mã: không có nút gửi yêu cầu (mã hiện khi InterData nạp)
  const milestone = page.locator('li', { hasText: 'Voucher VPS giảm 20%' }).first();
  await expect(milestone.getByText(/đang chuẩn bị mã voucher/)).toBeVisible();
  await expect(milestone.getByRole('button', { name: 'Gửi yêu cầu nhận quà' })).toHaveCount(0);
  const card = page.locator('li', { hasText: 'VPS Gold 2-2-30 FREE 3 tháng' }).first();
  await card.getByRole('button', { name: 'Gửi yêu cầu nhận quà' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/cấp trực tiếp vào tài khoản Portal/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Gửi yêu cầu' }).click();
  await expect(dialog.getByText('Vui lòng nhập email tài khoản Portal InterData.')).toBeVisible();
  await dialog.getByLabel('Email tài khoản Portal InterData').fill('khach.portal@example.test');
  await dialog.getByRole('button', { name: 'Gửi yêu cầu' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('tab', { name: /Đang xử lý/ }).click();
  await expect(page.getByText('Chờ xác minh tài khoản Portal')).toBeVisible();
  await expect(page.getByText('Tài khoản Portal: khach.portal@example.test')).toBeVisible();
});

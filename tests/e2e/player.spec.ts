import { expect, test, type Page } from '@playwright/test';
import { devTool, dismissHowTo, mockLoginNew, noHorizontalOverflow, passCaptchaIfAsked } from './helpers';

/** Luồng người chơi V2 qua giao diện thật (đăng nhập nhanh giả lập — dev server). Luồng tài khoản thật: auth.spec.ts */

async function prepare(page: Page): Promise<void> {
  await page.goto('/');
  await devTool(page, { action: 'clock', fixedNow: '2026-12-18T09:00:00+07:00' });
  await devTool(page, { action: 'campaignState', state: 'ACTIVE' });
}

async function skipOnboarding(page: Page): Promise<void> {
  await expect(page.getByRole('dialog', { name: 'Hướng dẫn cùng DATO' })).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ qua hướng dẫn' }).click();
  await expect(page.getByRole('dialog', { name: 'Hướng dẫn cùng DATO' })).toHaveCount(0);
}

async function runsUsed(page: Page): Promise<number> {
  const r = await page.request.get('/api/game/dashboard');
  expect(r.ok()).toBeTruthy();
  return ((await r.json()) as { data: { runs: { used: number } } }).data.runs.used;
}

test('Landing V2: teaser, CTA đăng ký/đăng nhập, thể lệ; không có điểm danh / "Giảm thêm"; không tràn ngang', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: /Đăng ký để chơi/ }).first()).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'Đăng nhập' })).toBeVisible();
  const body = page.locator('body');
  await expect(body).not.toContainText('Giảm thêm');
  await expect(body).not.toContainText(/điểm danh/i);
  await noHorizontalOverflow(page);
  await page.getByRole('contentinfo').getByRole('link', { name: 'Thể lệ' }).click();
  await page.waitForURL(/\/rules/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('DATO Christmas Quest 2026');
  await expect(page.locator('body')).not.toContainText('Giảm thêm');
  await noHorizontalOverflow(page);
});

test('Hero Noel: DATO tự lặp hành trình và hỗ trợ giảm chuyển động', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('.pl-hero');
  const board = hero.locator('.pl-journey-board');
  const finish = board.locator('.pl-journey-finish');
  await expect(hero.getByRole('heading', { name: 'Hành trình cùng DATO' })).toHaveCount(0);
  await expect(hero.getByText('Vượt ải, tích điểm nhận quà theo mốc.', { exact: false })).toHaveCount(0);
  await expect(hero.getByRole('button', { name: 'Xem lại' })).toHaveCount(0);
  await board.scrollIntoViewIfNeeded();
  await expect(board.locator('.pl-journey-stop[data-reached]').first()).toHaveAttribute('data-reached', 'true');
  await expect(finish).toHaveAttribute('data-reached', 'true');
  await expect(board.locator('[data-reached=true]')).toHaveCount(8);
  await noHorizontalOverflow(page);

  await expect(board.locator('[data-reached=true]')).toHaveCount(0);
  await expect(board.locator('.pl-journey-stop[data-reached]').first()).toHaveAttribute('data-reached', 'true');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(board.locator('[data-reached=true]')).toHaveCount(0);
});

test('Bản đồ / hướng dẫn chỉ sau đăng nhập', async ({ page }) => {
  await page.goto('/game');
  await page.waitForURL((u) => u.pathname !== '/game');
  await expect(page.locator('body')).not.toContainText('Kho quà cuối');
});

test('Hành trình: onboarding → bắt đầu lượt → giải màn 1 (1 minigame) → 30 điểm, mốc Voucher VPS giảm 20%', async ({ page }, info) => {
  await prepare(page);
  await mockLoginNew(page, `E2E ${info.project.name} ${Date.now() % 100000}`);
  await skipOnboarding(page);
  await noHorizontalOverflow(page);
  expect(await runsUsed(page)).toBe(0); // đăng nhập + hướng dẫn KHÔNG tiêu lượt

  await page.getByRole('button', { name: 'Bắt đầu lượt chơi', exact: true }).click();
  await page.waitForURL(/\/game\/[0-9a-f-]+\/1\/1$/);
  const runUrl = page.url();
  await expect(page.getByRole('grid').first()).toBeVisible();
  await noHorizontalOverflow(page);

  {
    await expect(page.getByRole('grid').first()).toBeVisible();
    // Lần đầu gặp loại minigame → "Cách chơi" tự mở, có Mục tiêu + bước + Mẹo
    const howto = page.getByRole('dialog', { name: /.+/ });
    await expect(howto.getByText('Mẹo:')).toBeVisible();
    await dismissHowTo(page);
    await Promise.all([page.waitForResponse((r) => r.url().includes('/api/dev/solve')), page.getByRole('button', { name: /Giải hộ/ }).click()]); // DEV: điền lời giải lên bảng
    await page.getByRole('button', { name: 'Kiểm tra', exact: true }).click(); // server kiểm tra như người chơi thật
    const dlg = page.getByRole('dialog');
    await expect(dlg.getByLabel('Cộng 30 điểm')).toBeVisible();
    await expect(dlg).toContainText('Điểm lượt: 30/240');
    await expect(dlg).toContainText('Hoàn thành màn 1');
    await expect(dlg).toContainText('Voucher VPS giảm 20%');
    await expect(dlg.getByRole('link', { name: /Sang màn 2/ })).toBeVisible();
  }
  expect(await runsUsed(page)).toBe(1);

  // Trở về bản đồ: tiếp tục ở màn 2; màn 1 đã xong vẫn giữ trạng thái
  await page.goto('/game');
  await expect(page.getByRole('link', { name: /Chơi tiếp|Tiếp tục chơi/ }).first()).toHaveAttribute('href', /\/2\/1$/);
  await page.goto(runUrl);
  await expect(page.getByRole('button', { name: /Kiểm tra/ })).toHaveCount(0);

  // Quà mốc đã vào kho quà
  await page.goto('/rewards');
  await expect(page.getByRole('heading', { name: 'Quà của tôi' })).toBeVisible();
  const voucher = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Voucher VPS giảm 20%' }) });
  const conditions = voucher.getByRole('list', { name: 'Điều kiện sử dụng' });
  await expect(conditions.getByRole('listitem')).toHaveText([
    'Áp dụng cho các dịch vụ VPS phổ thông nguyên giá.',
    'Áp dụng chu kỳ từ 1 năm.',
    'Không cộng dồn / áp dụng chung với các ưu đãi khác.',
    'Mỗi đơn hàng dùng tối đa một quyền lợi sự kiện.',
    'Hạn dùng đến hết ngày 25/12/2026.',
  ]);
  await expect(page.getByText('Quà cột mốc').first()).toBeVisible();
  await noHorizontalOverflow(page);

  await page.goto('/invite');
  await expect(page.getByRole('img', { name: /Mã QR link giới thiệu/ })).toBeVisible();
  await noHorizontalOverflow(page);
});

test('Xem lại hướng dẫn: đi hết các bước, không tiêu lượt', async ({ page }, info) => {
  await prepare(page);
  await mockLoginNew(page, `E2E tut ${info.project.name} ${Date.now() % 100000}`);
  await skipOnboarding(page);
  await page.goto('/game/tutorial');
  for (let i = 0; i < 10; i++) {
    const next = page.getByRole('button', { name: /Tiếp theo/ });
    if ((await next.count()) === 0) break;
    await next.click();
  }
  await expect(page.getByRole('main').getByRole('link', { name: /Về bản đồ hành trình/ })).toBeVisible();
  await noHorizontalOverflow(page);
  expect(await runsUsed(page)).toBe(0);
});

test('Kho quà cuối: lượt đủ 240 điểm + 8 màn → mở → quà vào kho quà', async ({ page }, info) => {
  await prepare(page);
  await mockLoginNew(page, `E2E vault ${info.project.name} ${Date.now() % 100000}`);
  await skipOnboarding(page);
  await devTool(page, { action: 'eligibleRun' });
  await page.goto('/game');
  await expect(page.getByRole('button', { name: 'Chỉnh âm lượng' })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByRole('link', { name: /Mở kho quà cuối/ }).first().click();
  await page.waitForURL(/\/treasure$/);
  await expect(page.getByText(/Bảng quà và xác suất|Số lượng có hạn|Không giới hạn/i)).toHaveCount(0);
  await noHorizontalOverflow(page);
  const treasurePath = new URL(page.url()).pathname.replace('/game/', '/api/runs/');
  const treasure = await page.request.get(treasurePath);
  expect(treasure.ok()).toBeTruthy();
  expect((await treasure.json()).data).toEqual({ eligible: true, claimed: null, score: 240, challengesCompleted: 8, underReview: false });
  await page.getByRole('button', { name: /Mở kho quà/ }).click();
  // Giải tức thì 8 màn bằng dev tool → điểm rủi ro gameplay chạm ngưỡng → hệ thống hỏi CAPTCHA (mock ở dev).
  // Đây là hành vi đúng: chỉ hỏi xác minh, không loại người chơi, không đổi tỷ lệ quà.
  await passCaptchaIfAsked(page, page.getByRole('link', { name: 'Xem kho quà của tôi' }));
  await page.goto('/rewards');
  await expect(page.getByText('Quà kho quà cuối').first()).toBeVisible();
});

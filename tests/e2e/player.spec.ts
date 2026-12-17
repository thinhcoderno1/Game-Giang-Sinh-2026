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

test('Bản đồ / hướng dẫn chỉ sau đăng nhập', async ({ page }) => {
  await page.goto('/game');
  await page.waitForURL((u) => u.pathname !== '/game');
  await expect(page.locator('body')).not.toContainText('Kho quà cuối');
});

test('Hành trình: onboarding → bắt đầu lượt → giải đủ màn 1 (3 minigame) → 30 điểm, mốc Voucher VPS giảm 20%', async ({ page }, info) => {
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

  for (let stage = 1; stage <= 3; stage++) {
    if (stage > 1) await page.waitForURL(new RegExp(`/1/${stage}$`));
    await expect(page.getByRole('grid').first()).toBeVisible();
    // Mỗi minigame màn 1 là một loại khác nhau → "Cách chơi" tự mở lần đầu, có Mục tiêu + bước + Mẹo
    const howto = page.getByRole('dialog', { name: /.+/ });
    await expect(howto.getByText('Mẹo:')).toBeVisible();
    await dismissHowTo(page);
    await Promise.all([page.waitForResponse((r) => r.url().includes('/api/dev/solve')), page.getByRole('button', { name: /Giải hộ/ }).click()]); // DEV: điền lời giải lên bảng
    await page.getByRole('button', { name: 'Kiểm tra', exact: true }).click(); // server kiểm tra như người chơi thật
    const dlg = page.getByRole('dialog');
    await expect(dlg.getByLabel('Cộng 10 điểm')).toBeVisible();
    await expect(dlg).toContainText(`Điểm lượt: ${stage * 10}/240`);
    if (stage < 3) {
      await dlg.getByRole('link', { name: /Minigame tiếp theo/ }).click();
    } else {
      await expect(dlg).toContainText('Hoàn thành màn 1');
      await expect(dlg).toContainText('Voucher VPS giảm 20%');
      await expect(dlg.getByRole('link', { name: /Sang màn 2/ })).toBeVisible();
    }
  }
  expect(await runsUsed(page)).toBe(1);

  // Trở về bản đồ: tiếp tục ở màn 2; minigame 1.1 đã xong vẫn giữ trạng thái
  await page.goto('/game');
  await expect(page.getByRole('link', { name: /Chơi tiếp|Tiếp tục chơi/ }).first()).toHaveAttribute('href', /\/2\/1$/);
  await page.goto(runUrl);
  await expect(page.getByRole('button', { name: /Kiểm tra/ })).toHaveCount(0);

  // Quà mốc đã vào kho quà
  await page.goto('/rewards');
  await expect(page.getByRole('heading', { name: 'Quà của tôi' })).toBeVisible();
  await expect(page.getByText('Voucher VPS giảm 20%').first()).toBeVisible();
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

test('Kho quà cuối: lượt đủ 240 điểm + 24 minigame → mở → quà vào kho quà', async ({ page }, info) => {
  await prepare(page);
  await mockLoginNew(page, `E2E vault ${info.project.name} ${Date.now() % 100000}`);
  await skipOnboarding(page);
  await devTool(page, { action: 'eligibleRun' });
  await page.goto('/game');
  await page.getByRole('link', { name: /Mở kho quà cuối/ }).first().click();
  await page.waitForURL(/\/treasure$/);
  await page.getByRole('button', { name: /Mở kho quà/ }).click();
  // Giải tức thì 24 minigame bằng dev tool → điểm rủi ro gameplay chạm ngưỡng → hệ thống hỏi CAPTCHA (mock ở dev).
  // Đây là hành vi đúng: chỉ hỏi xác minh, không loại người chơi, không đổi tỷ lệ quà.
  await passCaptchaIfAsked(page, page.getByRole('link', { name: 'Xem kho quà của tôi' }));
  await page.goto('/rewards');
  await expect(page.getByText('Quà kho quà cuối').first()).toBeVisible();
});

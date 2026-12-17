import { expect, type Locator, type Page } from '@playwright/test';

/** Đăng nhập nhanh bằng tài khoản GIẢ LẬP mới (dev only — bỏ qua email/mật khẩu để thử gameplay) */
export async function mockLoginNew(page: Page, name: string, returnTo = '/game'): Promise<void> {
  await page.goto(`/auth/mock?returnTo=${encodeURIComponent(returnTo)}`);
  await expect(page.getByRole('heading', { name: 'Chọn tài khoản giả lập' })).toBeVisible();
  await page.getByLabel('Tên hiển thị').fill(name);
  await page.getByRole('button', { name: 'Tạo & đăng nhập' }).click();
  await page.waitForURL((u) => u.pathname === returnTo);
}

export async function devTool(page: Page, body: Record<string, unknown>): Promise<void> {
  const csrf = (await page.context().cookies()).find((c) => c.name === 'dq_csrf')?.value ?? '';
  const res = await page.request.post('/api/dev/tools', { data: body, headers: { 'x-csrf-token': csrf, origin: new URL(page.url()).origin } });
  expect(res.ok(), await res.text()).toBeTruthy();
}

export async function noHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

/**
 * Nếu hệ thống hỏi CAPTCHA (mock ở dev) thì tick "Tôi không phải máy".
 * Dev tool giải tức thì nhiều minigame → điểm rủi ro gameplay chạm ngưỡng → CAPTCHA có điều kiện. Đây là hành vi đúng.
 */
export async function passCaptchaIfAsked(page: Page, ready: Locator): Promise<void> {
  const captcha = page.getByRole('checkbox', { name: 'Tôi không phải máy' });
  await captcha.or(ready).first().waitFor({ timeout: 30_000 });
  if (await captcha.isVisible()) await captcha.check();
  await ready.first().waitFor({ timeout: 30_000 });
}

/** Lấy liên kết mới nhất gửi tới email trong hộp thư giả lập (trang /dev, EMAIL_TRANSPORT=dev) */
export async function devMailLink(page: Page, to: string, pathPrefix: string): Promise<string> {
  await page.goto('/dev#hop-thu');
  const item = page.locator('#hop-thu li', { hasText: to }).first();
  await expect(item).toBeVisible();
  const href = await item.locator(`a[href*="${pathPrefix}"]`).first().getAttribute('href');
  if (!href) throw new Error('no link in dev mail');
  return new URL(href).pathname + new URL(href).search;
}

export function uniqueEmail(tag: string): string {
  return `${tag}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@example.test`;
}

/** Lần đầu gặp một loại minigame, hộp thoại "Cách chơi" tự mở — đóng nó (strict: bắt buộc phải xuất hiện) */
export async function dismissHowTo(page: Page, strict = true): Promise<void> {
  const ok = page.getByRole('button', { name: 'Đã hiểu, chơi ngay' });
  if (strict) await ok.waitFor({ timeout: 10_000 });
  else if (!(await ok.isVisible().catch(() => false))) return;
  await ok.click();
  await ok.waitFor({ state: 'hidden' });
}

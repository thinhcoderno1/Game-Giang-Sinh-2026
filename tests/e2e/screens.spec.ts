import { test } from '@playwright/test';
import { devTool, dismissHowTo, mockLoginNew, passCaptchaIfAsked } from './helpers';

/** Ảnh chụp giao diện V2 để rà soát thủ công (không assert). Chạy: pnpm exec playwright test screens --project=mobile-390 */
test('chụp màn hình các trang chính', async ({ page }, info) => {
  const shot = (n: string) => page.screenshot({ path: `test-results/shots/${info.project.name}-${n}.png`, fullPage: true });
  await page.goto('/');
  await devTool(page, { action: 'clock', fixedNow: '2026-12-18T09:00:00+07:00' });
  await shot('landing');
  await mockLoginNew(page, `Shot ${Date.now() % 1000}`);
  await shot('onboarding');
  await page.getByRole('button', { name: 'Bỏ qua hướng dẫn' }).click();
  await shot('map');
  await page.getByRole('button', { name: 'Bắt đầu lượt chơi', exact: true }).click();
  await page.waitForURL(/\/1\/1$/);
  await page.getByRole('grid').first().waitFor();
  await page.getByRole('button', { name: 'Đã hiểu, chơi ngay' }).waitFor();
  await shot('challenge-1-1-howto');
  await dismissHowTo(page);
  await shot('challenge-1-1');
  await Promise.all([page.waitForResponse((r) => r.url().includes('/api/dev/solve')), page.getByRole('button', { name: /Giải hộ/ }).click()]);
  await page.getByRole('button', { name: 'Kiểm tra', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  await shot('challenge-1-1-done');
  // Các engine khác ở màn khó (dev skipTo đi qua service thật)
  for (const [lv, st] of [[2, 1], [4, 1], [7, 1], [8, 1]] as const) {
    await devTool(page, { action: 'skipTo', level: lv, stage: st });
    const runId = ((await (await page.request.get('/api/game/dashboard')).json()) as { data: { currentRun: { runId: string } } }).data.currentRun.runId;
    await page.goto(`/game/${runId}/${lv}/${st}`);
    await passCaptchaIfAsked(page, page.getByRole('grid'));
    await page.waitForTimeout(500);
    await dismissHowTo(page, false);
    await shot(`challenge-${lv}-${st}`);
  }
  await page.goto('/game');
  await shot('map-progress');
  await page.goto('/rewards');
  await shot('rewards');
  await page.goto('/invite');
  await shot('invite');
});

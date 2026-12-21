import { expect, test } from '@playwright/test';

test('Nhạc nền phát sau tương tác và tiếp tục khi chuyển trang', async ({ page, isMobile }) => {
  await page.addInitScript((touchOnly) => {
    const Audio = window.AudioContext ?? (Reflect.get(window, 'webkitAudioContext') as typeof AudioContext | undefined);
    if (!Audio) return;
    const createCompressor = Audio.prototype.createDynamicsCompressor;
    let analyser: AnalyserNode | undefined;
    Audio.prototype.createDynamicsCompressor = function () {
      const compressor = createCompressor.call(this);
      Reflect.set(window, 'suspendTestAudio', this.suspend.bind(this));
      analyser = this.createAnalyser();
      compressor.connect(analyser);
      return compressor;
    };
    Reflect.set(window, 'readAudioPeak', () => {
      if (!analyser) return 0;
      const samples = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(samples);
      return Math.max(...samples.map(Math.abs));
    });

    if (touchOnly) {
      // Lần chạm đầu có thể chỉ cấp quyền phát qua touchend trên trình duyệt di động.
      window.addEventListener('pointerup', (event) => event.stopImmediatePropagation(), { capture: true, once: true });
      window.addEventListener('touchend', (event) => event.preventDefault(), { capture: true, passive: false, once: true });
    }
  }, isMobile);

  await page.goto('/');
  const supportsAudio = await page.evaluate(() => !!(window.AudioContext ?? Reflect.get(window, 'webkitAudioContext')));
  test.skip(!supportsAudio, 'Trình duyệt kiểm thử không cung cấp Web Audio.');
  const title = page.locator('#pl-title');
  await expect(title).toBeVisible();
  if (isMobile) await title.tap();
  else await title.click();

  const audioPeak = () => page.evaluate(() => Reflect.get(window, 'readAudioPeak')());
  await expect.poll(audioPeak).toBeGreaterThan(0.001);
  const enableMusic = page.getByRole('button', { name: 'Bật nhạc nền' });
  await expect(enableMusic).toHaveCount(0);

  await page.evaluate(() => Reflect.get(window, 'suspendTestAudio')());
  await expect(enableMusic).toBeInViewport();
  if (isMobile) await enableMusic.tap();
  else await enableMusic.click();
  await expect(enableMusic).toHaveCount(0);

  await page.getByRole('link', { name: 'Xem thể lệ và điều kiện nhận quà' }).click();
  await page.waitForURL('**/rules#giai-thuong');
  await expect.poll(audioPeak).toBeGreaterThan(0.001);
});

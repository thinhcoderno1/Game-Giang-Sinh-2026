import { expect, test } from '@playwright/test';
import { mockLoginNew } from './helpers';

/** SEC-01 / AUTH-01 qua HTTP thật: CSRF, IDOR, input sai, chưa đăng nhập. Chỉ cần chạy 1 project. */
test.describe('Bảo mật API', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'chạy 1 lần'));

  test('AUTH-01: chưa đăng nhập → 401, không cấp lượt/quà', async ({ request }) => {
    for (const path of ['/api/game/dashboard', '/api/rewards', '/api/referrals/me', '/api/campaign/prizes', '/api/runs/00000000-0000-4000-8000-000000000000']) {
      const r = await request.get(path);
      expect(r.status(), path).toBe(401);
    }
    const start = await request.post('/api/runs/start');
    expect([401, 403]).toContain(start.status());
    const page = await request.get('/');
    expect(page.ok()).toBeTruthy();
  });

  test('V2 §6: trước đăng nhập KHÔNG lộ bảng quà / tồn kho / xác suất / bản đồ qua API hay HTML', async ({ request }) => {
    const pub = await request.get('/api/campaign/public');
    expect(pub.ok()).toBeTruthy();
    const raw = await pub.text();
    for (const leak of ['remaining', 'Probability', 'weightBp', 'quantity', 'prizes', 'challenges', 'FREE_VPS', 'VPS_88']) {
      expect(raw, leak).not.toContain(leak);
    }
    const body = JSON.parse(raw) as { data: { highlights: { name: string }[] } };
    expect(body.data.highlights.map((h) => h.name)).toEqual(['Cloud Platinum 2 vCPU - 2GB RAM - 30GB SSD FREE', 'VPS AMD 2 vCPU - 2GB RAM - 30GB SSD FREE', 'VPS Platinum 2 vCPU - 2GB RAM - 30GB SSD FREE', 'Voucher -88% / 70% / 60%']);
    for (const path of ['/', '/rules']) {
      const html = await (await request.get(path)).text();
      for (const leak of ['remainingQuantity', 'currentProbability', 'Số lượng giới hạn', 'tỷ lệ trúng thưởng', 'Voucher VPS giảm 68%', 'điểm danh', 'Giảm thêm']) {
        expect(html, `${path}: ${leak}`).not.toContain(leak);
      }
    }
  });

  test('Quyền xem quà của người chơi và admin tách biệt', async ({ page }) => {
    await mockLoginNew(page, `Sec Prize ${Date.now() % 100000}`);
    const catalog = await page.request.get('/api/campaign/prizes');
    expect(catalog.ok()).toBeTruthy();
    const { data } = await catalog.json();
    expect(data.prizes.length).toBeGreaterThan(0);
    for (const prize of data.prizes) expect(Object.keys(prize).sort()).toEqual(['code', 'conditions', 'name', 'tier']);
    expect((await page.request.get('/api/admin/rewards')).status()).toBe(401);
    for (const path of ['/admin/campaign', '/admin/rewards']) {
      const response = await page.request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(307);
      expect(response.headers().location).toContain('/admin/login');
    }
  });

  test('SEC-01: CSRF / Origin / JSON hỏng / IDOR bị chặn, không lộ stack trace', async ({ page, browser }) => {
    await page.goto('/');
    await mockLoginNew(page, `Sec A ${Date.now() % 100000}`);
    const csrf = (await page.context().cookies()).find((c) => c.name === 'dq_csrf')!.value;
    const origin = new URL(page.url()).origin;

    // 1. Thiếu header CSRF
    let r = await page.request.post('/api/runs/start', { headers: { origin } });
    expect(r.status()).toBe(403);
    expect((await r.json()).error.code).toBe('CSRF_FAILED');
    // 2. Origin lạ
    r = await page.request.post('/api/runs/start', { headers: { origin: 'https://evil.example', 'x-csrf-token': csrf } });
    expect(r.status()).toBe(403);
    // 3. Token giả (không có chữ ký hợp lệ)
    r = await page.request.post('/api/runs/start', { headers: { origin, 'x-csrf-token': 'abc.def' } });
    expect(r.status()).toBe(403);
    // 4. JSON hỏng / payload sai kiểu
    r = await page.request.post('/api/rewards/not-a-uuid/redeem', { headers: { origin, 'x-csrf-token': csrf, 'content-type': 'application/json' }, data: '{bad json' });
    expect(r.status()).toBeGreaterThanOrEqual(400);
    expect(r.status()).toBeLessThan(500);
    const text = await r.text();
    expect(text).not.toMatch(/at \w+ \(|node_modules|prisma|stack/i);

    // 5. IDOR: người B truy cập lượt chơi của A
    const started = await page.request.post('/api/runs/start', { headers: { origin, 'x-csrf-token': csrf } });
    expect(started.ok()).toBeTruthy();
    const runId = ((await started.json()) as { data: { runId: string } }).data.runId;
    const st = await page.request.post(`/api/runs/${runId}/levels/1/1/start`, { headers: { origin, 'x-csrf-token': csrf } });
    expect(st.ok()).toBeTruthy();
    const ctxB = await browser.newContext();
    const pageB = await ctxB.newPage();
    await pageB.goto('/');
    await mockLoginNew(pageB, `Sec B ${Date.now() % 100000}`);
    const csrfB = (await ctxB.cookies()).find((c) => c.name === 'dq_csrf')!.value;
    const m = await pageB.request.get(`/api/runs/${runId}`);
    expect(m.status()).toBe(404);
    const g = await pageB.request.get(`/api/runs/${runId}/levels/1/1`);
    expect(g.status()).toBe(404);
    const s = await pageB.request.post(`/api/runs/${runId}/levels/1/1/submit`, { headers: { origin, 'x-csrf-token': csrfB }, data: { state: [0, 0, 0] } });
    expect([400, 404]).toContain(s.status());
    const c = await pageB.request.post(`/api/runs/${runId}/treasure/claim`, { headers: { origin, 'x-csrf-token': csrfB } });
    expect(c.status()).toBe(404);
    const solve = await pageB.request.get(`/api/dev/solve?runId=${runId}&level=1&stage=1`);
    expect(solve.status()).toBe(404);
    await ctxB.close();
  });

  test('Header bảo mật có mặt', async ({ request }) => {
    const r = await request.get('/');
    const h = r.headers();
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-robots-tag']).toContain('noindex'); // không phải production → noindex
  });
});

/**
 * KIỂM THỬ TẢI (local) — đo thật, không suy đoán năng lực.
 * Chạy với server đã build: xem TEST_REPORT.md. CHỈ cho phép target localhost + DB localhost.
 *
 *   LOAD_BASE_URL=http://localhost:3100 DATABASE_URL=postgresql://…/dato_load pnpm load:test
 *
 * Kịch bản:
 *  1. 500 người dùng đồng thời GET /api/game/dashboard (lần đầu + lần 2)
 *  2. 500 người dùng đồng thời bắt đầu lượt + bắt đầu minigame 1.1 (sinh puzzle phía server)
 *  3. 50 người đủ điều kiện đồng thời POST /treasure/claim  → kiểm tra không phát vượt tồn kho
 *  4. 1 người gửi 50 claim đồng thời cho cùng lượt → đúng 1 quà
 *  5. 50 người tranh 1 suất cuối (mọi quà giới hạn còn 1 suất VPS_88, các quà khác hết)
 */
import 'dotenv/config';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { scriptPrisma } from '../../scripts/prisma-client';

const BASE = process.env.LOAD_BASE_URL ?? 'http://localhost:3100';
const DB = process.env.DATABASE_URL ?? '';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE) || !/@(localhost|127\.0\.0\.1)[:/]/.test(DB) || !/dato_load/.test(DB)) {
  console.error('Từ chối: load test chỉ chạy với LOAD_BASE_URL localhost và DATABASE_URL trỏ tới DB dato_load local.');
  process.exit(1);
}
const SECRET = process.env.SESSION_SECRET!;
const db = scriptPrisma();
const b64 = (b: Buffer) => b.toString('base64url');
const sha = (s: string) => createHash('sha256').update(s).digest('base64url');
const csrf = () => {
  const n = b64(randomBytes(18));
  return `${n}.${createHmac('sha256', SECRET).update(`csrf:${n}`).digest('base64url')}`;
};

interface VU { id: string; token: string; csrf: string }
async function makeUsers(n: number, tag: string): Promise<VU[]> {
  const out: VU[] = [];
  for (let i = 0; i < n; i++) {
    const u = await db.user.create({ data: { portalUserId: `load-${tag}-${i}-${b64(randomBytes(4))}`, verifiedAt: new Date(), emailVerifiedAt: new Date(), portalCreatedAt: new Date('2025-01-01'), displayName: `Load ${i}` } });
    const token = b64(randomBytes(32));
    await db.session.create({ data: { id: sha(token), userId: u.id, expiresAt: new Date(Date.now() + 3600_000) } });
    out.push({ id: u.id, token, csrf: csrf() });
  }
  return out;
}

async function req(vu: VU, method: 'GET' | 'POST', path: string): Promise<{ ms: number; status: number; body: { ok?: boolean; data?: unknown; error?: { code: string } } }> {
  const t = performance.now();
  const r = await fetch(BASE + path, {
    method,
    headers: { cookie: `dq_session=${vu.token}; dq_csrf=${vu.csrf}`, 'x-csrf-token': vu.csrf, origin: BASE, 'content-type': 'application/json' },
    body: method === 'POST' ? '{}' : undefined,
  });
  const body = await r.json().catch(() => ({}));
  return { ms: performance.now() - t, status: r.status, body };
}

function stats(name: string, rs: { ms: number; status: number; body: { ok?: boolean; error?: { code: string } } }[], wallMs: number) {
  const ms = rs.map((r) => r.ms).sort((a, b) => a - b);
  const q = (p: number) => ms[Math.min(ms.length - 1, Math.floor(p * ms.length))]!.toFixed(0);
  const codes: Record<string, number> = {};
  for (const r of rs) {
    const k = r.body.ok ? `${r.status} ok` : `${r.status} ${r.body.error?.code ?? '?'}`;
    codes[k] = (codes[k] ?? 0) + 1;
  }
  const row = { scenario: name, requests: rs.length, wall_ms: wallMs.toFixed(0), rps: ((rs.length / wallMs) * 1000).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), max: ms[ms.length - 1]!.toFixed(0), codes: JSON.stringify(codes) };
  console.log(row);
  return row;
}

async function burst(name: string, vus: VU[], fn: (v: VU) => ReturnType<typeof req>) {
  const t = performance.now();
  const rs = await Promise.all(vus.map(fn));
  return { rs, row: stats(name, rs, performance.now() - t) };
}

async function eligibleRun(campaignId: string, userId: string): Promise<string> {
  const grant = await db.runGrant.create({ data: { campaignId, userId, source: 'DEFAULT', batch: 0 } });
  await db.campaignUser.createMany({ data: [{ campaignId, userId, referralCode: b64(randomBytes(6)).toUpperCase().replace(/[^A-Z2-9]/g, 'X').slice(0, 8) }], skipDuplicates: true });
  const run = await db.gameRun.create({ data: { campaignId, userId, grantId: grant.id, runNumber: 1, status: 'FINAL_ELIGIBLE' } });
  // V2: 24 minigame × 10 điểm = 240 (đủ điều kiện kho quà cuối)
  await db.pointEvent.createMany({
    data: Array.from({ length: 24 }, (_, i) => ({ campaignId, userId, runId: run.id, sourceType: 'CHALLENGE_COMPLETE' as const, sourceKey: `${run.id}:${Math.floor(i / 3) + 1}:${(i % 3) + 1}`, points: 10 })),
  });
  return run.id;
}

/** Ảnh chụp tồn kho + số quà đã cấp theo từng quà giới hạn */
async function snapshot(campaignId: string) {
  const defs = await db.rewardDefinition.findMany({ where: { campaignId, sourceType: 'FINAL', quantity: { not: null } }, include: { inventory: true } });
  const out = new Map<string, { remaining: number; granted: number }>();
  for (const d of defs) out.set(d.code, { remaining: d.inventory!.remainingQuantity, granted: await db.rewardGrant.count({ where: { rewardDefinitionId: d.id } }) });
  return out;
}

/** Bất biến theo chênh lệch: số quà cấp thêm == số suất bị trừ, tồn kho không âm, không trùng quà cuối/FREE */
async function invariants(before: Awaited<ReturnType<typeof snapshot>>, campaignId: string) {
  const after = await snapshot(campaignId);
  let ok = true;
  for (const [code, a] of after) {
    const b = before.get(code)!;
    if (a.remaining < 0 || a.granted - b.granted !== b.remaining - a.remaining) ok = false;
  }
  const dupFinal = await db.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM (SELECT run_id FROM reward_grants WHERE source_type='FINAL' GROUP BY run_id HAVING count(*) > 1) x`;
  const dupFree = await db.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM (SELECT user_id FROM free_reward_claims GROUP BY user_id HAVING count(*) > 1) x`;
  return { inventoryConsistent: ok, duplicateFinalPerRun: Number(dupFinal[0]!.n), duplicateFreePerUser: Number(dupFree[0]!.n) };
}

const campaign = await db.campaign.findFirstOrThrow({ where: { slug: process.env.CAMPAIGN_SLUG ?? 'noel-2026' } });
console.log(`Target ${BASE} · campaign ${campaign.state}`);

// warm-up
const warm = await makeUsers(5, 'warm');
await Promise.all(warm.map((v) => req(v, 'GET', '/api/game/dashboard')));

const vus = await makeUsers(500, 'a');
const r1 = await burst('500 × GET dashboard đồng thời (lần đầu: tạo hồ sơ)', vus, (v) => req(v, 'GET', '/api/game/dashboard'));
const r1b = await burst('500 × GET dashboard đồng thời (lần 2)', vus, (v) => req(v, 'GET', '/api/game/dashboard'));
const r2a = await burst('500 × POST bắt đầu lượt đồng thời', vus, (v) => req(v, 'POST', '/api/runs/start'));
const startedRuns = new Map<string, string>();
r2a.rs.forEach((r, i) => {
  const id = (r.body.data as { runId?: string } | undefined)?.runId;
  if (id) startedRuns.set(vus[i]!.id, id);
});
const r2 = await burst('500 × POST bắt đầu minigame 1.1 đồng thời (sinh puzzle)', vus, (v) => req(v, 'POST', `/api/runs/${startedRuns.get(v.id)}/levels/1/1/start`));

const claimers = await makeUsers(50, 'c');
const runIds = new Map<string, string>();
for (const c of claimers) runIds.set(c.id, await eligibleRun(campaign.id, c.id));
const snap3 = await snapshot(campaign.id);
const r3 = await burst('50 × final claim đồng thời (50 người)', claimers, (v) => req(v, 'POST', `/api/runs/${runIds.get(v.id)}/treasure/claim`));
const inv3 = await invariants(snap3, campaign.id);
console.log('Bất biến sau kịch bản 3:', inv3);

const [single] = await makeUsers(1, 's');
const sRun = await eligibleRun(campaign.id, single!.id);
const r4 = await burst('50 × claim cùng 1 lượt (1 người)', Array(50).fill(single), (v) => req(v, 'POST', `/api/runs/${sRun}/treasure/claim`));
const grants4 = await db.rewardGrant.count({ where: { runId: sRun, sourceType: 'FINAL' } });
console.log('Số quà cuối của lượt đó:', grants4);

// Kịch bản 5: chỉ còn 1 suất giới hạn (VPS_88), các quà giới hạn khác hết → 50 người tranh
const limited = await db.rewardDefinition.findMany({ where: { campaignId: campaign.id, sourceType: 'FINAL', quantity: { not: null } } });
const beforeGrants = await db.rewardGrant.count({ where: { definition: { code: 'VPS_88' } } });
for (const d of limited) {
  const granted = await db.rewardGrant.count({ where: { rewardDefinitionId: d.id } });
  // Mô phỏng cuối sự kiện: VPS_88 còn đúng 1 suất, mọi quà giới hạn khác hết (dữ liệu DB load test riêng)
  const target = d.code === 'VPS_88' ? Math.min(1, d.quantity! - granted) : 0;
  await db.rewardInventory.update({ where: { rewardDefinitionId: d.id }, data: { remainingQuantity: target } });
}
const contenders = await makeUsers(50, 'x');
const cRuns = new Map<string, string>();
for (const c of contenders) cRuns.set(c.id, await eligibleRun(campaign.id, c.id));
const snap5 = await snapshot(campaign.id);
const r5 = await burst('50 người tranh 1 suất cuối', contenders, (v) => req(v, 'POST', `/api/runs/${cRuns.get(v.id)}/treasure/claim`));
const afterGrants = await db.rewardGrant.count({ where: { definition: { code: 'VPS_88' } } });
const rem88 = (await db.rewardInventory.findFirstOrThrow({ where: { definition: { code: 'VPS_88' } } })).remainingQuantity;
const otherLimitedWon = await db.rewardGrant.count({ where: { runId: { in: [...cRuns.values()] }, definition: { quantity: { not: null }, code: { not: 'VPS_88' } } } });
const inv5 = await invariants(snap5, campaign.id);
console.log('Kịch bản 5:', { ...inv5, vps88WonInBurst: afterGrants - beforeGrants, vps88Remaining: rem88, otherLimitedWonWhileOutOfStock: otherLimitedWon });

console.log('\nTÓM TẮT (JSON):');
console.log(JSON.stringify({ rows: [r1.row, r1b.row, r2a.row, r2.row, r3.row, r4.row, r5.row], inv3, grants4, scenario5: { ...inv5, won: afterGrants - beforeGrants, remaining: rem88, otherLimitedWon } }, null, 2));
await db.$disconnect();

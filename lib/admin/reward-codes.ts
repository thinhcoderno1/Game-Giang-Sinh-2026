import 'server-only';
import { prisma, type Tx } from '@/lib/db';
import { CONFIG_VERSION } from '@/lib/campaign/definition';
import { getCampaign } from '@/lib/campaign/service';
import { audit } from '@/lib/server/audit';
import { AppError } from '@/lib/server/errors';
import { withTx } from '@/lib/server/tx';
import { assignUniqueCode } from '@/lib/services/reward-codes';
import { CAN_OPERATE, CAN_READ, assertRole, type AdminActor } from './rbac';

/**
 * Quản lý mã voucher (Admin). Giá trị mã KHÔNG ghi vào audit — chỉ ghi số lượng/hành động.
 * - Mã chung (SHARED): đặt/thay mã cho từng quà (giảm ≤50%).
 * - Mã riêng (UNIQUE): nạp mã cho quà giảm ≥60% hoặc FREE; tự gán bù cho quà còn chờ mã.
 * Không có thao tác xóa mã đã gán cho người chơi.
 */
export const CODE_RE = /^[A-Za-z0-9_-]{3,64}$/;
const MAX_IMPORT = 2000;

export interface CodeRow {
  rewardCode: string;
  name: string;
  source: 'MILESTONE' | 'FINAL';
  mode: 'SHARED' | 'UNIQUE';
  /** Mã chung hiện hành (chỉ admin thấy) */
  sharedCode: string | null;
  /** Mã riêng: tổng đã nạp / đã gán / còn trống; số quà đã trúng còn chờ mã */
  pool: { total: number; assigned: number; free: number; waiting: number } | null;
}

function why(reason: string): string {
  const r = reason.trim();
  if (r.length < 3) throw new AppError('VALIDATION_FAILED', 'Vui lòng nhập lý do (ví dụ: mã do phòng Kinh doanh cấp ngày …).');
  return r.slice(0, 500);
}

async function codeDefinition(campaignId: string, rewardCode: string) {
  const def = await prisma.rewardDefinition.findFirst({ where: { campaignId, configVersion: CONFIG_VERSION, code: rewardCode } });
  if (!def || (def.codeMode !== 'SHARED' && def.codeMode !== 'UNIQUE')) throw new AppError('NOT_FOUND', 'Quà này không dùng mã voucher.');
  return def;
}

async function validateCodeBatch(tx: Tx, campaignId: string, rewardCode: string, codes: string[]): Promise<Set<string>> {
  // Serialize admin writes across reward pools so a code can't be added to two rewards concurrently.
  await tx.$queryRaw`SELECT id FROM campaigns WHERE id = ${campaignId}::uuid FOR UPDATE`;
  const matches = await tx.rewardCode.findMany({
    where: { campaignId, code: { in: codes, mode: 'insensitive' } },
    select: { rewardCode: true, code: true },
  });
  if (matches.some((row) => row.rewardCode !== rewardCode)) {
    throw new AppError('CONFLICT', 'Một hoặc nhiều mã đã được dùng cho phần quà khác.');
  }
  return new Set(matches.map((row) => row.code.toUpperCase()));
}

/** Analyst (chỉ đọc) không thấy nguyên mã */
function maskCode(code: string | null, actor: AdminActor): string | null {
  if (!code || actor.role !== 'ANALYST') return code;
  return `${code.slice(0, 2)}…`;
}

export async function listCodeRewards(actor: AdminActor | null): Promise<CodeRow[]> {
  assertRole(actor, CAN_READ);
  const c = await getCampaign();
  const defs = await prisma.rewardDefinition.findMany({
    where: { campaignId: c.id, configVersion: CONFIG_VERSION, codeMode: { in: ['SHARED', 'UNIQUE'] } },
    orderBy: { sortOrder: 'asc' },
  });
  const codes = await prisma.rewardCode.groupBy({ by: ['rewardCode', 'mode'], where: { campaignId: c.id }, _count: { _all: true }, _max: { code: true } });
  const assigned = await prisma.rewardCode.groupBy({ by: ['rewardCode'], where: { campaignId: c.id, mode: 'UNIQUE', assignedGrantId: { not: null } }, _count: { _all: true } });
  const shared = await prisma.rewardCode.findMany({ where: { campaignId: c.id, mode: 'SHARED' }, select: { rewardCode: true, code: true } });
  const waiting = await prisma.rewardGrant.groupBy({
    by: ['rewardDefinitionId'],
    where: { campaignId: c.id, voucherCode: null, status: { in: ['AVAILABLE', 'REVIEW'] }, definition: { codeMode: 'UNIQUE' } },
    _count: { _all: true },
  });
  return defs.map((d) => {
    const mode = d.codeMode as 'SHARED' | 'UNIQUE';
    if (mode === 'SHARED') {
      return { rewardCode: d.code, name: d.name, source: d.sourceType, mode, sharedCode: maskCode(shared.find((s) => s.rewardCode === d.code)?.code ?? null, actor), pool: null };
    }
    const total = codes.find((x) => x.rewardCode === d.code && x.mode === 'UNIQUE')?._count._all ?? 0;
    const used = assigned.find((x) => x.rewardCode === d.code)?._count._all ?? 0;
    return {
      rewardCode: d.code,
      name: d.name,
      source: d.sourceType,
      mode,
      sharedCode: null,
      pool: { total, assigned: used, free: total - used, waiting: waiting.find((w) => w.rewardDefinitionId === d.id)?._count._all ?? 0 },
    };
  });
}

/** Đặt (hoặc thay) mã chung cho các lượt gửi email tiếp theo. */
export async function setSharedCode(actor: AdminActor | null, rewardCode: string, code: string, reason: string): Promise<{ replaced: boolean }> {
  assertRole(actor, CAN_OPERATE);
  const r = why(reason);
  const value = code.trim();
  if (!CODE_RE.test(value)) throw new AppError('VALIDATION_FAILED', 'Mã chỉ gồm chữ, số, "-" hoặc "_" (3–64 ký tự).');
  const c = await getCampaign();
  const def = await codeDefinition(c.id, rewardCode);
  if (def.codeMode !== 'SHARED') throw new AppError('VALIDATION_FAILED', 'Quà này dùng mã riêng cho từng người — hãy nạp kho mã.');
  return withTx(async (tx) => {
    await validateCodeBatch(tx, c.id, rewardCode, [value]);
    const old = await tx.rewardCode.findFirst({ where: { campaignId: c.id, rewardCode, mode: 'SHARED' } });
    if (old) await tx.rewardCode.update({ where: { id: old.id }, data: { code: value, createdAt: new Date(), createdBy: actor.username } });
    else await tx.rewardCode.create({ data: { campaignId: c.id, rewardCode, mode: 'SHARED', code: value, createdBy: actor.username } });
    await audit(tx, { actorType: 'ADMIN', actorId: actor.id, action: 'REWARD_SHARED_CODE_SET', entityType: 'reward_definition', entityId: def.id, after: { rewardCode, replaced: !!old }, reason: r });
    return { replaced: !!old };
  });
}

/**
 * Nạp mã riêng (mỗi dòng một mã) cho quà giảm ≥60%. Bỏ qua mã trùng; sau đó gán bù theo thứ tự trúng
 * cho các quà đã trúng mà chưa có mã.
 */
export async function importUniqueCodes(actor: AdminActor | null, rewardCode: string, raw: string, reason: string): Promise<{ added: number; duplicates: number; backfilled: number }> {
  assertRole(actor, CAN_OPERATE);
  const r = why(reason);
  const list = [...new Map(raw.split(/[\s,;]+/).filter(Boolean).map((x) => [x.toUpperCase(), x])).values()];
  if (list.length === 0) throw new AppError('VALIDATION_FAILED', 'Chưa có mã nào. Dán mỗi dòng một mã.');
  if (list.length > MAX_IMPORT) throw new AppError('VALIDATION_FAILED', `Tối đa ${MAX_IMPORT} mã mỗi lần nạp.`);
  const bad = list.filter((x) => !CODE_RE.test(x));
  if (bad.length) throw new AppError('VALIDATION_FAILED', `${bad.length} mã không hợp lệ (chỉ chữ, số, "-", "_", 3–64 ký tự). Ví dụ: ${bad[0]!.slice(0, 20)}`);
  const c = await getCampaign();
  const def = await codeDefinition(c.id, rewardCode);
  if (def.codeMode !== 'UNIQUE') throw new AppError('VALIDATION_FAILED', 'Quà này dùng mã chung — hãy đặt mã chung.');
  return withTx(async (tx) => {
    const existing = await validateCodeBatch(tx, c.id, rewardCode, list);
    const data = list.filter((code) => !existing.has(code.toUpperCase())).map((code) => ({ campaignId: c.id, rewardCode, mode: 'UNIQUE', code, createdBy: actor.username }));
    const { count: added } = await tx.rewardCode.createMany({ data, skipDuplicates: true });
    // Gán bù cho quà đã trúng nhưng chưa có mã (cũ trước), khóa từng quà để không gán 2 lần
    const waiting = await tx.$queryRaw<{ id: string }[]>`
      SELECT g.id FROM reward_grants g
      WHERE g.campaign_id = ${c.id}::uuid AND g.reward_definition_id = ${def.id}::uuid AND g.voucher_code IS NULL AND g.status IN ('AVAILABLE', 'REVIEW')
      ORDER BY g.granted_at, g.id FOR UPDATE`;
    let backfilled = 0;
    for (const g of waiting) {
      if (!(await assignUniqueCode(tx, c.id, rewardCode, g.id))) break;
      backfilled++;
    }
    await audit(tx, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: 'REWARD_UNIQUE_CODES_IMPORTED',
      entityType: 'reward_definition',
      entityId: def.id,
      after: { rewardCode, submitted: list.length, added, backfilled },
      reason: r,
    });
    return { added, duplicates: list.length - added, backfilled };
  });
}

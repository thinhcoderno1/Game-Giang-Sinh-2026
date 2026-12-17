/**
 * Thuật toán bốc quà cuối (§4.4) — hàm thuần, RNG được truyền vào.
 * Server dùng crypto.randomInt (CSPRNG). Mock RNG CHỈ dùng trong test (PRIZE-10).
 *
 * Quy tắc hết suất: quà giới hạn hết tồn kho (hoặc FREE khi tài khoản đã có 1 FREE) bị loại;
 * phần trọng số bị loại chỉ chuyển sang nhóm Common theo tỷ lệ trọng số Common gốc.
 * Quà giới hạn còn lại GIỮ NGUYÊN xác suất ban đầu.
 */
export interface DrawCandidate {
  code: string;
  weightBp: number;
  /** true = quà giới hạn suất */
  limited: boolean;
  isFree: boolean;
  /** Còn tồn kho (chỉ có nghĩa với quà giới hạn) */
  inStock: boolean;
}

export interface DrawResult {
  code: string;
  r1: number;
  r2: number | null;
  availableLimited: string[];
  limitedAvailableWeight: number;
}

export type RandomInt = (maxExclusive: number) => number;

export function validateWeights(defs: DrawCandidate[], total = 10_000): string[] {
  const errors: string[] = [];
  const sum = defs.reduce((s, d) => s + d.weightBp, 0);
  if (sum !== total) errors.push(`Tổng trọng số ${sum} ≠ ${total}`);
  for (const d of defs) {
    if (!Number.isInteger(d.weightBp) || d.weightBp < 0) errors.push(`Trọng số không hợp lệ: ${d.code}`);
  }
  if (!defs.some((d) => !d.limited && d.weightBp > 0)) errors.push('Thiếu nhóm Common');
  return errors;
}

function checked(v: number, max: number): number {
  if (!Number.isInteger(v) || v < 0 || v >= max) throw new Error('RNG trả giá trị ngoài miền');
  return v;
}

export function drawFinal(defs: DrawCandidate[], opts: { accountHasFree: boolean; total?: number }, randomInt: RandomInt): DrawResult {
  const total = opts.total ?? 10_000;
  const errors = validateWeights(defs, total);
  if (errors.length) throw new Error(`Cấu hình quà không hợp lệ: ${errors.join('; ')}`);
  const availableLimited = defs.filter((d) => d.limited && d.inStock && !(d.isFree && opts.accountHasFree));
  const limitedAvailableWeight = availableLimited.reduce((s, d) => s + d.weightBp, 0);
  const r1 = checked(randomInt(total), total);
  if (r1 < limitedAvailableWeight) {
    let acc = 0;
    for (const d of availableLimited) {
      acc += d.weightBp;
      if (r1 < acc) return { code: d.code, r1, r2: null, availableLimited: availableLimited.map((x) => x.code), limitedAvailableWeight };
    }
  }
  const commons = defs.filter((d) => !d.limited);
  const commonBase = commons.reduce((s, d) => s + d.weightBp, 0);
  const r2 = checked(randomInt(commonBase), commonBase);
  let acc = 0;
  for (const d of commons) {
    acc += d.weightBp;
    if (r2 < acc) return { code: d.code, r1, r2, availableLimited: availableLimited.map((x) => x.code), limitedAvailableWeight };
  }
  throw new Error('unreachable: draw out of range');
}

/** Xác suất hiện tại của từng quà (để hiển thị minh bạch, cùng công thức với backend) */
export function currentProbabilities(defs: DrawCandidate[], opts: { accountHasFree: boolean; total?: number }): Record<string, number> {
  const total = opts.total ?? 10_000;
  const out: Record<string, number> = {};
  const availableLimited = defs.filter((d) => d.limited && d.inStock && !(d.isFree && opts.accountHasFree));
  const limitedAvailableWeight = availableLimited.reduce((s, d) => s + d.weightBp, 0);
  const commons = defs.filter((d) => !d.limited);
  const commonBase = commons.reduce((s, d) => s + d.weightBp, 0);
  for (const d of defs) out[d.code] = 0;
  for (const d of availableLimited) out[d.code] = d.weightBp / total;
  const commonMass = (total - limitedAvailableWeight) / total;
  for (const d of commons) out[d.code] = (commonMass * d.weightBp) / commonBase;
  return out;
}

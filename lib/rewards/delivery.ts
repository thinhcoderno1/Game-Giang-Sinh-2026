export type VoucherDelivery = 'PENDING' | 'READY' | 'SENT';

export const VOUCHER_INBOX_HINT = 'Nếu không thấy email trong Hộp thư đến, hãy kiểm tra mục Quảng cáo / Spam / Thư rác.';

export function voucherConditionItems(conditions: string): string[] {
  return conditions
    .split(/(?<=[.!?])\s+(?=\p{Lu})|;\s*|,\s+(?=chu kỳ\s)|\r?\n/u)
    .map((condition) => condition.trim())
    .filter((condition) => condition && condition !== 'Hạn dùng theo thể lệ.')
    .map((condition) => condition.replace(/^\p{Ll}/u, (letter) => letter.toLocaleUpperCase('vi-VN')))
    .map((condition) => /[.!?…]$/.test(condition) ? condition : `${condition}.`);
}

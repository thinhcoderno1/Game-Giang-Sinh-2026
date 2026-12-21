export type VoucherDelivery = 'PENDING' | 'READY' | 'SENT';

const VOUCHER_CONDITION_LABELS = new Map([
  ['Áp dụng toàn bộ VPS phổ thông.', 'Áp dụng cho các dịch vụ VPS phổ thông nguyên giá.'],
  ['Áp dụng toàn bộ Cloud Server phổ thông.', 'Áp dụng cho các dịch vụ Cloud Server phổ thông nguyên giá.'],
  ['Cộng thêm 3 tháng sử dụng cho dịch vụ VPS phổ thông hiện có (không phải VPS miễn phí).', 'Cộng thêm 3 tháng sử dụng cho VPS phổ thông đăng ký mới hoặc đang sử dụng.'],
  ['Chu kỳ từ 1 năm.', 'Áp dụng chu kỳ từ 1 năm.'],
  ['Không cộng dồn.', 'Không cộng dồn / áp dụng chung với các ưu đãi khác.'],
]);

export function voucherBonus(name: string): string | undefined {
  return name.match(/\+\s*(\d+ tháng sử dụng|\d+\s*GB SSD)$/u)?.[1];
}

export function voucherConditionItems({ name, conditions }: { name: string; conditions: string }): string[] {
  const items = conditions
    .split(/(?<=[.!?])\s+(?=\p{Lu})|;\s*|,\s+(?=chu kỳ\s)|\r?\n/u)
    .map((condition) => condition.trim())
    .filter((condition) => condition && condition !== 'Hạn dùng theo thể lệ.')
    .map((condition) => condition.replace(/^\p{Ll}/u, (letter) => letter.toLocaleUpperCase('vi-VN')))
    .map((condition) => /[.!?…]$/.test(condition) ? condition : `${condition}.`)
    .map((condition) => VOUCHER_CONDITION_LABELS.get(condition) ?? condition);

  const bonus = voucherBonus(name);
  if (!bonus) return items;

  const contact = `Vui lòng liên hệ Phòng Kinh doanh để nhận thêm ${bonus}.`;
  const discount = name.match(/giảm (\d+%)/u)?.[1];
  return discount
    ? [`Áp dụng mã voucher để được giảm ${discount}.`, contact, ...items]
    : [contact, ...items];
}

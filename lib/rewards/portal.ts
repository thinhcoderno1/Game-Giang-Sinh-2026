/**
 * Phần thưởng phải CẤP TRỰC TIẾP vào tài khoản Portal InterData (dịch vụ miễn phí, cộng SSD, cộng ngày sử dụng).
 * Khi nhận các quà này người chơi khai báo email tài khoản Portal → yêu cầu "Chờ xác minh" → nhân sự InterData đối soát thủ công.
 * Voucher / mã giảm giá KHÔNG cần xác minh Portal và giữ nguyên quy trình hiện tại.
 * Dùng chung client/server (không chứa bí mật).
 */
export const PORTAL_REWARD_KINDS = ['FREE_SERVICE', 'SSD', 'DAYS'] as const;

export function requiresPortal(kind: string): boolean {
  return (PORTAL_REWARD_KINDS as readonly string[]).includes(kind);
}

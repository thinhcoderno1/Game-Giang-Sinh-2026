/** Cấu hình bốc quà chỉ dùng trên server và trong script khởi tạo chiến dịch. */
import { CLOUD_1Y, MILESTONES, VPS_1Y, VOUCHER_RULES, type RewardDef } from './definition';

export interface FinalRewardDef extends RewardDef {
  /** null = không giới hạn suất */
  quantity: number | null;
  weightBp: number;
  isFree: boolean;
}

const FREE_CONDITION =
  'Dịch vụ 3 tháng, không bắt buộc mua thêm để nhận. Tối đa 1 quà FREE mỗi tài khoản trong toàn sự kiện. Áp dụng voucher trên Portal InterData theo hướng dẫn trong email. Không tự động gia hạn có phí.';

/**
 * Kho quà cuối v3 (17/12/2026). Số lượng theo yêu cầu người quản lý dự án — KHÔNG hiển thị số lượng cho người chơi.
 * Trọng số (tỷ lệ trúng) là ĐỀ XUẤT chờ InterData duyệt (OI-R-01): quà giới hạn tổng 5,2%;
 * 4 voucher "giảm 50% + …" không giới hạn chia đều 94,8% (tỷ lệ trúng cao).
 * Tổng weight 10000 bp. Quà giới hạn hết suất → phần xác suất đó chuyển sang 4 voucher không giới hạn (giữ cơ chế cũ).
 */
export const FINAL_REWARDS: FinalRewardDef[] = [
  { code: 'FREE_CLOUD_PLATINUM', name: 'Cloud Platinum 2-2-30 FREE 3 tháng', kind: 'FREE_SERVICE', tier: 'LEGENDARY', quantity: 1, weightBp: 10, isFree: true, codeMode: 'UNIQUE', conditions: FREE_CONDITION },
  { code: 'FREE_VPS_AMD', name: 'VPS AMD 2-2-30 FREE 3 tháng', kind: 'FREE_SERVICE', tier: 'LEGENDARY', quantity: 2, weightBp: 20, isFree: true, codeMode: 'UNIQUE', conditions: FREE_CONDITION },
  { code: 'FREE_VPS_PLATINUM', name: 'VPS Platinum 2-2-30 FREE 3 tháng', kind: 'FREE_SERVICE', tier: 'LEGENDARY', quantity: 2, weightBp: 20, isFree: true, codeMode: 'UNIQUE', conditions: FREE_CONDITION },
  { code: 'FREE_VPS_GOLD', name: 'VPS Gold 2-2-30 FREE 3 tháng', kind: 'FREE_SERVICE', tier: 'LEGENDARY', quantity: 2, weightBp: 20, isFree: true, codeMode: 'UNIQUE', conditions: FREE_CONDITION },
  { code: 'VPS_88', name: 'Voucher VPS giảm 88%', kind: 'VOUCHER', tier: 'EPIC', quantity: 2, weightBp: 50, isFree: false, codeMode: 'UNIQUE', conditions: VPS_1Y + VOUCHER_RULES },
  { code: 'VPS_70_1M', name: 'Voucher VPS giảm 70% + 1 tháng sử dụng', kind: 'VOUCHER', tier: 'RARE', quantity: 5, weightBp: 200, isFree: false, codeMode: 'UNIQUE', conditions: VPS_1Y + VOUCHER_RULES },
  { code: 'CLOUD_60_1M', name: 'Voucher Cloud Server giảm 60% + 1 tháng sử dụng', kind: 'VOUCHER', tier: 'RARE', quantity: 5, weightBp: 200, isFree: false, codeMode: 'UNIQUE', conditions: CLOUD_1Y + VOUCHER_RULES },
  { code: 'VPS_50_3M', name: 'Voucher VPS giảm 50% + 3 tháng sử dụng', kind: 'VOUCHER', tier: 'COMMON', quantity: null, weightBp: 2370, isFree: false, codeMode: 'SHARED', conditions: VPS_1Y + VOUCHER_RULES },
  { code: 'CLOUD_50_3M', name: 'Voucher Cloud Server giảm 50% + 3 tháng sử dụng', kind: 'VOUCHER', tier: 'COMMON', quantity: null, weightBp: 2370, isFree: false, codeMode: 'SHARED', conditions: CLOUD_1Y + VOUCHER_RULES },
  { code: 'VPS_50_SSD10', name: 'Voucher VPS giảm 50% + 10GB SSD', kind: 'VOUCHER', tier: 'COMMON', quantity: null, weightBp: 2370, isFree: false, codeMode: 'SHARED', conditions: VPS_1Y + VOUCHER_RULES },
  { code: 'CLOUD_50_SSD10', name: 'Voucher Cloud Server giảm 50% + 10GB SSD', kind: 'VOUCHER', tier: 'COMMON', quantity: null, weightBp: 2370, isFree: false, codeMode: 'SHARED', conditions: CLOUD_1Y + VOUCHER_RULES },
];

/** Tổng số suất quà giới hạn (v3: 19). Dùng để kiểm tra cấu hình khi Admin phê duyệt. */
export const FINAL_LIMITED_TOTAL = FINAL_REWARDS.reduce((s, f) => s + (f.quantity ?? 0), 0);

export const TOTAL_WEIGHT_BP = 10_000;

export function limitedWeightBase(defs: FinalRewardDef[] = FINAL_REWARDS): number {
  return defs.filter((d) => d.quantity !== null).reduce((s, d) => s + d.weightBp, 0);
}

export function commonWeightBase(defs: FinalRewardDef[] = FINAL_REWARDS): number {
  return defs.filter((d) => d.quantity === null).reduce((s, d) => s + d.weightBp, 0);
}

export function findRewardDef(code: string): RewardDef | undefined {
  return (
    FINAL_REWARDS.find((r) => r.code === code) ??
    MILESTONES.find((r) => r.code === code)
  );
}

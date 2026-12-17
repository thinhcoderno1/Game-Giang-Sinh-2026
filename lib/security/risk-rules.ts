/**
 * Luật chấm điểm rủi ro (V2 §5) — thuần TypeScript để kiểm thử độc lập.
 *
 * Nguyên tắc (không được vi phạm):
 * - Tín hiệu chỉ dùng để YÊU CẦU CAPTCHA hoặc đưa vào HÀNG ĐỢI RÀ SOÁT THỦ CÔNG. Không tự động loại/khóa người chơi.
 * - KHÔNG bao giờ đổi tỷ lệ trúng thưởng hay độ khó theo điểm rủi ro.
 * - Dùng chung IP (nhóm "network") hoặc hoàn thành nhanh (nhóm "gameplay") KHÔNG thể một mình đưa tài khoản vào rà soát:
 *   mỗi nhóm bị chặn trần và rà soát cần ≥ 2 nhóm mạnh khác nhau.
 */

export type RiskCategory = 'device' | 'referral' | 'gameplay' | 'network';

export interface SignalDef {
  weight: number;
  category: RiskCategory;
  label: string;
}

export const SIGNALS = {
  /** ≥ DEVICE_SHARED_MIN tài khoản đăng nhập trên cùng một thiết bị (cookie thiết bị) */
  DEVICE_SHARED: { weight: 25, category: 'device', label: 'Nhiều tài khoản trên cùng thiết bị' },
  /** Người được mời dùng chung thiết bị với người mời */
  REFERRAL_SAME_DEVICE: { weight: 40, category: 'referral', label: 'Người được mời dùng chung thiết bị với người mời' },
  /** Nhiều người được mời của cùng một người mời dùng chung thiết bị với nhau (cụm tài khoản) */
  REFERRAL_CLUSTER: { weight: 30, category: 'referral', label: 'Cụm tài khoản được mời dùng chung thiết bị' },
  /** Số referral hợp lệ tăng bất thường trong 1 giờ */
  REFERRAL_VELOCITY: { weight: 20, category: 'referral', label: 'Tốc độ mời bất thường' },
  /** Nhiều tài khoản được mời được tạo sát nhau về thời gian */
  REFERRAL_BURST: { weight: 15, category: 'referral', label: 'Tài khoản được mời tạo dồn dập' },
  /** Hoàn thành nhanh hơn ngưỡng tối thiểu hợp lý của con người cho kích thước bảng */
  FAST_SOLVE: { weight: 4, category: 'gameplay', label: 'Giải nhanh bất thường' },
  /** Nộp đúng mà không có bất kỳ lần lưu tiến độ trung gian nào trên bảng lớn */
  NO_INTERACTION: { weight: 6, category: 'gameplay', label: 'Không có tương tác trung gian' },
  /** Rất nhiều tài khoản cùng IP trong 24 giờ (văn phòng/trường học là bình thường → trọng số rất thấp) */
  IP_CROWD: { weight: 2, category: 'network', label: 'Nhiều tài khoản cùng mạng' },
} as const satisfies Record<string, SignalDef>;

export type SignalKind = keyof typeof SIGNALS;

/** Trần điểm từng nhóm: tốc độ + IP cộng lại tối đa 40 < REVIEW_SCORE */
export const CATEGORY_CAP: Record<RiskCategory, number> = { device: 50, referral: 80, gameplay: 30, network: 10 };
/** Nhóm "mạnh" được tính vào điều kiện ≥ 2 nhóm khi đưa vào rà soát */
const STRONG: ReadonlySet<RiskCategory> = new Set(['device', 'referral', 'gameplay']);

export const CAPTCHA_SCORE = 30;
export const REVIEW_SCORE = 60;
export const DEVICE_SHARED_MIN = 3;
export const IP_CROWD_MIN = 15;
export const REFERRAL_VELOCITY_PER_HOUR = 20;
export const REFERRAL_BURST_MIN = 5;
export const REFERRAL_BURST_WINDOW_MS = 10 * 60_000;

export interface RiskAssessment {
  score: number;
  byCategory: Record<RiskCategory, number>;
  strongCategories: RiskCategory[];
  captcha: boolean;
  review: boolean;
}

export function assessRisk(signals: readonly { kind: string; weight: number }[]): RiskAssessment {
  const byCategory: Record<RiskCategory, number> = { device: 0, referral: 0, gameplay: 0, network: 0 };
  for (const s of signals) {
    const def = (SIGNALS as Record<string, SignalDef>)[s.kind];
    if (!def) continue;
    byCategory[def.category] += Math.max(0, s.weight);
  }
  let score = 0;
  for (const c of Object.keys(byCategory) as RiskCategory[]) {
    byCategory[c] = Math.min(byCategory[c], CATEGORY_CAP[c]);
    score += byCategory[c];
  }
  const strongCategories = (Object.keys(byCategory) as RiskCategory[]).filter((c) => STRONG.has(c) && byCategory[c] > 0);
  return {
    score,
    byCategory,
    strongCategories,
    captcha: score >= CAPTCHA_SCORE,
    review: score >= REVIEW_SCORE && strongCategories.length >= 2,
  };
}

/**
 * Thời gian tối thiểu hợp lý (ms) để một người giải xong một minigame theo engine/kích thước.
 * Dưới ngưỡng này chỉ tạo tín hiệu FAST_SOLVE trọng số thấp — không từ chối kết quả, không trừ điểm.
 */
export function fastSolveFloorMs(engine: string, size: number): number {
  const cells = size * size;
  switch (engine) {
    case 'circuit':
      return cells * 120;
    case 'grid':
      return cells * 180;
    case 'nonogram':
      return cells * 150;
    case 'lights':
      return 2_000 + cells * 80;
    default:
      return cells * 100;
  }
}

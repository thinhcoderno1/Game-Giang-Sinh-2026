/**
 * ĐỊNH NGHĨA CHIẾN DỊCH — nguồn duy nhất của các thông số nghiệp vụ.
 * V2.0 (16/12/2026): cơ chế theo "UPDATE REQUIREMENTS — DATO CHRISTMAS QUEST V2.0" do quản lý dự án cung cấp.
 * v4 (17/12/2026): 8 màn × 1 minigame (30 điểm/màn) theo yêu cầu người quản lý — rút ngắn thời gian chơi; quà & mốc giữ nguyên.
 * v3 (17/12/2026): quà mốc + kho quà cuối mới theo yêu cầu người quản lý dự án (xem FINAL_REWARDS). Xử lý hết suất giữ như V1.
 * KHÔNG sửa các thông số này khi chưa có phê duyệt của InterData và cập nhật CONFIG_VERSION.
 * File này dùng chung client/server: không chứa bí mật.
 */

/** v3 (17/12/2026): bảng quà mốc + kho quà cuối mới theo yêu cầu người quản lý dự án; cấp mã chung/mã riêng. */
export const CONFIG_VERSION = '2026.12.17-v3';
export const RULES_VERSION = 'quest-v2';

export const CAMPAIGN = {
  slug: 'noel-2026',
  name: 'DATO Christmas Quest 2026',
  headline: 'VƯỢT ẢI GIÁNG SINH – TÍCH ĐIỂM SĂN QUÀ',
  subheadline: '8 màn chơi logic • Đến hết 25/12/2026',
  timezone: 'Asia/Ho_Chi_Minh',
  /** 00:00 17/12/2026 GMT+7 — quyết định người quản lý 17/12/2026: mở chơi ngay khi Admin kích hoạt (trước đây 18/12). */
  startAt: '2026-12-16T17:00:00.000Z',
  /** 00:00 26/12/2026 GMT+7 (exclusive) — hết chơi, referral, nhận quà cuối */
  endAt: '2026-12-25T17:00:00.000Z',
  /** 00:00 01/01/2027 GMT+7 (exclusive) — hạn sử dụng quà (dự kiến) */
  redeemUntil: '2026-12-31T17:00:00.000Z',
} as const;

/**
 * Quyết định người quản lý 17/12/2026: mỗi màn chỉ 1 minigame (trước: 3) để khách chơi nhanh.
 * Mỗi màn hoàn thành +30 điểm; 8 màn/lượt = 240 điểm → các mốc 30/90/150/180/240 giữ nguyên
 * (đạt sau màn 1/3/5/6/8).
 */
export const POINTS = {
  challengeComplete: 30,
  challengesPerLevel: 1,
  totalChallenges: 8,
  maxPerRun: 240,
  /** Mở kho quà cuối: 240 điểm VÀ đủ 8 màn của lượt */
  finalThreshold: 240,
  levelsRequiredForFinal: 8,
} as const;

export const REFERRAL = {
  /** Mỗi 10 referral hợp lệ = 1 lượt chơi bổ sung, không giới hạn cứng */
  perExtraRun: 10,
  /** Referral hợp lệ khi người được mời hoàn thành đủ N màn đầu trong một lượt (quyết định 17/12/2026: 3 màn, vì mỗi màn chỉ còn 1 minigame) */
  qualifyingLevels: 3,
  message: 'Mời 10 bạn – Nhận thêm 1 lượt chơi',
} as const;

/**
 * V2: quà cột mốc chỉ nhận MỘT LẦN trên mỗi tài khoản trong toàn chương trình
 * (xét theo điểm của bất kỳ lượt nào đạt mốc). Quà cuối: mỗi lượt đủ điều kiện nhận 1 phần.
 */
export const MILESTONE_SCOPE = 'ACCOUNT' as const;

export type Tier = 'LEGENDARY' | 'EPIC' | 'RARE' | 'COMMON';
/** DISCOUNT/SSD/DAYS chỉ còn ở quà đã cấp theo cấu hình cũ (v2); cấu hình v3 dùng VOUCHER, FREE_SERVICE, ACCESS. */
export type RewardKind = 'DISCOUNT' | 'SSD' | 'DAYS' | 'FREE_SERVICE' | 'VOUCHER' | 'ACCESS';

/**
 * Cách cấp mã (quyết định người quản lý 17/12/2026):
 * - SHARED: quà giảm từ 50% trở xuống — mọi người nhận cùng quà dùng CHUNG một mã (Admin nhập mã).
 * - UNIQUE: quà giảm từ 60% trở lên (số lượng có hạn) — mỗi lượt trúng nhận MỘT mã riêng từ kho mã Admin nạp sẵn,
 *   tránh chia sẻ/dùng lại.
 * - NONE: không dùng mã (dịch vụ FREE cấp vào tài khoản Portal; mở khóa kho quà).
 */
export type CodeMode = 'SHARED' | 'UNIQUE' | 'NONE';

export interface RewardDef {
  code: string;
  name: string;
  kind: RewardKind;
  tier: Tier;
  /** Mô tả điều kiện hiển thị cho người chơi (chờ InterData duyệt chi tiết) */
  conditions: string;
  codeMode: CodeMode;
}

export interface MilestoneDef extends RewardDef {
  key: 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'LEGENDARY';
  label: string;
  points: number;
  requiresAllLevels: boolean;
}

const VPS_1Y = 'Áp dụng toàn bộ VPS phổ thông, chu kỳ từ 1 năm.';
const CLOUD_1Y = 'Áp dụng toàn bộ Cloud Server phổ thông, chu kỳ từ 1 năm.';
const VOUCHER_RULES = ' Không cộng dồn; mỗi đơn hàng dùng tối đa một quyền lợi sự kiện. Hạn dùng theo thể lệ.';

export const MILESTONES: MilestoneDef[] = [
  { key: 'BRONZE', label: 'Bronze', points: 30, code: 'MILESTONE_VPS_20', name: 'Voucher VPS giảm 20%', kind: 'VOUCHER', tier: 'COMMON', requiresAllLevels: false, codeMode: 'SHARED', conditions: VPS_1Y + VOUCHER_RULES },
  { key: 'SILVER', label: 'Silver', points: 90, code: 'MILESTONE_VPS_3M', name: 'Voucher VPS +3 tháng sử dụng', kind: 'VOUCHER', tier: 'COMMON', requiresAllLevels: false, codeMode: 'SHARED', conditions: 'Cộng thêm 3 tháng sử dụng cho dịch vụ VPS phổ thông hiện có (không phải VPS miễn phí), chu kỳ từ 1 năm.' + VOUCHER_RULES },
  { key: 'GOLD', label: 'Gold', points: 150, code: 'MILESTONE_VPS_35', name: 'Voucher VPS giảm 35%', kind: 'VOUCHER', tier: 'COMMON', requiresAllLevels: false, codeMode: 'SHARED', conditions: VPS_1Y + VOUCHER_RULES },
  { key: 'DIAMOND', label: 'Diamond', points: 180, code: 'MILESTONE_VPS_45', name: 'Voucher VPS giảm 45%', kind: 'VOUCHER', tier: 'COMMON', requiresAllLevels: false, codeMode: 'SHARED', conditions: VPS_1Y + VOUCHER_RULES },
  { key: 'LEGENDARY', label: 'Legendary', points: 240, code: 'FINAL_ACCESS', name: 'Mở khóa kho quà cuối', kind: 'ACCESS', tier: 'LEGENDARY', requiresAllLevels: true, codeMode: 'NONE', conditions: 'Cần 240 điểm và hoàn thành đủ 8 màn của lượt chơi. Mỗi lượt đủ điều kiện nhận 1 phần quà cuối.' },
];

export interface FinalRewardDef extends RewardDef {
  /** null = không giới hạn suất */
  quantity: number | null;
  weightBp: number;
  isFree: boolean;
}

const FREE_CONDITION =
  'Dịch vụ 3 tháng, không bắt buộc mua thêm để nhận. Tối đa 1 quà FREE mỗi tài khoản trong toàn sự kiện. Cấp vào tài khoản Portal InterData sau khi nhân sự xác minh. Không tự động gia hạn có phí.';

/**
 * Kho quà cuối v3 (17/12/2026). Số lượng theo yêu cầu người quản lý dự án — KHÔNG hiển thị số lượng cho người chơi.
 * Trọng số (tỷ lệ trúng) là ĐỀ XUẤT chờ InterData duyệt (OI-R-01): quà giới hạn tổng 5,2%;
 * 4 voucher "giảm 50% + …" không giới hạn chia đều 94,8% (tỷ lệ trúng cao).
 * Tổng weight 10000 bp. Quà giới hạn hết suất → phần xác suất đó chuyển sang 4 voucher không giới hạn (giữ cơ chế cũ).
 */
export const FINAL_REWARDS: FinalRewardDef[] = [
  { code: 'FREE_CLOUD_PLATINUM', name: 'Cloud Platinum 2-2-30 FREE 3 tháng', kind: 'FREE_SERVICE', tier: 'LEGENDARY', quantity: 1, weightBp: 10, isFree: true, codeMode: 'NONE', conditions: FREE_CONDITION },
  { code: 'FREE_VPS_AMD', name: 'VPS AMD 2-2-30 FREE 3 tháng', kind: 'FREE_SERVICE', tier: 'LEGENDARY', quantity: 2, weightBp: 20, isFree: true, codeMode: 'NONE', conditions: FREE_CONDITION },
  { code: 'FREE_VPS_PLATINUM', name: 'VPS Platinum 2-2-30 FREE 3 tháng', kind: 'FREE_SERVICE', tier: 'LEGENDARY', quantity: 2, weightBp: 20, isFree: true, codeMode: 'NONE', conditions: FREE_CONDITION },
  { code: 'FREE_VPS_GOLD', name: 'VPS Gold 2-2-30 FREE 3 tháng', kind: 'FREE_SERVICE', tier: 'LEGENDARY', quantity: 2, weightBp: 20, isFree: true, codeMode: 'NONE', conditions: FREE_CONDITION },
  { code: 'VPS_88', name: 'Voucher VPS giảm 88%', kind: 'VOUCHER', tier: 'EPIC', quantity: 2, weightBp: 50, isFree: false, codeMode: 'UNIQUE', conditions: VPS_1Y + ' Mã riêng, dùng một lần.' + VOUCHER_RULES },
  { code: 'VPS_70_1M', name: 'Voucher VPS giảm 70% + 1 tháng sử dụng', kind: 'VOUCHER', tier: 'RARE', quantity: 5, weightBp: 200, isFree: false, codeMode: 'UNIQUE', conditions: VPS_1Y + ' Mã riêng, dùng một lần.' + VOUCHER_RULES },
  { code: 'CLOUD_60_1M', name: 'Voucher Cloud Server giảm 60% + 1 tháng sử dụng', kind: 'VOUCHER', tier: 'RARE', quantity: 5, weightBp: 200, isFree: false, codeMode: 'UNIQUE', conditions: CLOUD_1Y + ' Mã riêng, dùng một lần.' + VOUCHER_RULES },
  { code: 'VPS_50_3M', name: 'Voucher VPS giảm 50% + 3 tháng sử dụng', kind: 'VOUCHER', tier: 'COMMON', quantity: null, weightBp: 2370, isFree: false, codeMode: 'SHARED', conditions: VPS_1Y + VOUCHER_RULES },
  { code: 'CLOUD_50_3M', name: 'Voucher Cloud Server giảm 50% + 3 tháng sử dụng', kind: 'VOUCHER', tier: 'COMMON', quantity: null, weightBp: 2370, isFree: false, codeMode: 'SHARED', conditions: CLOUD_1Y + VOUCHER_RULES },
  { code: 'VPS_50_SSD10', name: 'Voucher VPS giảm 50% + 10GB SSD', kind: 'VOUCHER', tier: 'COMMON', quantity: null, weightBp: 2370, isFree: false, codeMode: 'SHARED', conditions: VPS_1Y + VOUCHER_RULES },
  { code: 'CLOUD_50_SSD10', name: 'Voucher Cloud Server giảm 50% + 10GB SSD', kind: 'VOUCHER', tier: 'COMMON', quantity: null, weightBp: 2370, isFree: false, codeMode: 'SHARED', conditions: CLOUD_1Y + VOUCHER_RULES },
];

/** Tổng số suất quà giới hạn (v3: 19). Dùng để kiểm tra cấu hình khi Admin phê duyệt. */
export const FINAL_LIMITED_TOTAL = FINAL_REWARDS.reduce((s, f) => s + (f.quantity ?? 0), 0);

export const TOTAL_WEIGHT_BP = 10_000;

/**
 * Bậc độ khó THẬT (nội bộ) và nhãn HIỂN THỊ cho khách (quyết định 17/12/2026 — tạo cảm giác "chinh phục được"):
 *   very-easy → "Dễ" · easy → "Trung bình" · hard / very-hard → "Thử thách".
 * Không hiển thị "Rất khó" / "Khó" cho khách.
 */
export type DifficultyTier = 'very-easy' | 'easy' | 'hard' | 'very-hard';
export type Difficulty = 'Dễ' | 'Trung bình' | 'Thử thách';
export const DIFFICULTY_LABEL: Record<DifficultyTier, Difficulty> = { 'very-easy': 'Dễ', easy: 'Trung bình', hard: 'Thử thách', 'very-hard': 'Thử thách' };

export type EngineId = 'circuit' | 'lights' | 'grid' | 'nonogram';

/** Một minigame trong màn. params là thông số độ khó (cân bằng qua playtest; KHÔNG chỉnh theo tồn kho/quà). */
export interface ChallengeDef {
  /** Mỗi màn 1 minigame (v4) — luôn 1 */
  stage: 1;
  engine: EngineId;
  variant: string;
  size: number;
  name: string;
  hint: string;
  params: Record<string, number>;
}

export interface LevelDef {
  level: number;
  name: string;
  /** Bậc độ khó thật (nội bộ) */
  tier: DifficultyTier;
  /** Nhãn hiển thị cho khách = DIFFICULTY_LABEL[tier] */
  difficulty: Difficulty;
  /** Thời gian mục tiêu của màn — giả thuyết, cần playtest */
  targetMinutes: [number, number];
  story: string;
  challenges: [ChallengeDef];
}

const C = {
  circuit: (stage: 1, size: number, variant: 'classic' | 'dark', params: Record<string, number>): ChallengeDef => ({
    stage, engine: 'circuit', variant, size, params,
    name: variant === 'dark' ? 'Nối mạch trong bóng tối' : 'Nối mạch máy chủ',
    hint: variant === 'dark'
      ? 'Xoay các đoạn dây để điện chạy từ cục pin tới tất cả máy chủ. Màn này không có chấm đỏ báo đầu dây hở.'
      : 'Xoay các đoạn dây để điện chạy từ cục pin tới tất cả máy chủ.',
  }),
  lights: (stage: 1, size: number, variant: 'plus' | 'cross' | 'ring3', params: Record<string, number>): ChallengeDef => ({
    stage, engine: 'lights', variant, size, params,
    name: variant === 'ring3' ? 'Đồng bộ 3 trạng thái' : variant === 'cross' ? 'Khởi động lại chéo' : 'Khởi động lại cụm máy',
    hint: variant === 'ring3'
      ? 'Đưa tất cả máy về Tắt. Chạm 1 máy: máy đó và 4 máy sát bên tiến 1 bước Tắt → Chờ → Lỗi → Tắt.'
      : variant === 'cross'
        ? 'Tắt hết máy Lỗi. Chạm 1 máy: máy đó và 4 máy ở góc chéo cùng đổi trạng thái.'
        : 'Tắt hết máy Lỗi. Chạm 1 máy: máy đó và 4 máy sát bên cùng đổi trạng thái.',
  }),
  grid: (stage: 1, size: number, variant: 'binary' | 'latin' | 'futoshiki', params: Record<string, number>): ChallengeDef => ({
    stage, engine: 'grid', variant, size, params,
    name: variant === 'binary' ? 'Cân bằng bit' : variant === 'latin' ? 'Phân bổ tài nguyên' : 'Sắp xếp tải máy chủ',
    hint: variant === 'binary'
      ? 'Điền 0/1: mỗi hàng, cột có số 0 và 1 bằng nhau; không có 3 số giống nhau liền nhau; không có 2 hàng (hoặc 2 cột) giống hệt nhau.'
      : variant === 'latin'
        ? 'Điền số sao cho mỗi hàng và mỗi cột đủ các số, không số nào lặp lại (giống Sudoku mini).'
        : 'Điền số không lặp trên mỗi hàng, mỗi cột và đúng mọi dấu lớn hơn / nhỏ hơn.',
  }),
  nonogram: (stage: 1, size: number, params: Record<string, number>): ChallengeDef => ({
    stage, engine: 'nonogram', variant: 'classic', size, params,
    name: 'Khôi phục ảnh dữ liệu',
    hint: 'Tô đúng các ô để hiện ra bức ảnh ẩn. Số ở đầu hàng/cột = độ dài các đoạn ô tô liền nhau, theo thứ tự.',
  }),
};

const L = (tier: DifficultyTier) => ({ tier, difficulty: DIFFICULTY_LABEL[tier] });

/**
 * 8 màn × 1 minigame (v4, 17/12/2026 — quyết định người quản lý: rút ngắn lượt chơi cho khách bận).
 * Giữ thông số độ khó đã cân chỉnh (difficulty-v4), chọn 1 minigame/màn, dễ dần → khó:
 * - Màn 1–3 RẤT DỄ (hiển thị "Dễ"), màn 4–6 DỄ (hiển thị "Trung bình") → đa số khách đạt mốc 30/90/150/180.
 * - Màn 7 KHÓ, màn 8 RẤT KHÓ (hiển thị "Thử thách") — chỉ cần cho kho quà cuối (240 điểm + 8/8 màn).
 * Thời gian mục tiêu là GIẢ THUYẾT cần playtest (cả lượt ước 18–33 phút). Mỗi lượt sinh đề riêng từ seed crypto.
 */
export const LEVELS: LevelDef[] = [
  { level: 1, name: 'Khởi động xưởng quà', ...L('very-easy'), targetMinutes: [1, 2],
    story: 'Xưởng quà Giáng sinh mất điện. Cùng DATO khởi động lại hệ thống đầu tiên.',
    challenges: [C.grid(1, 3, 'latin', { givenRatio: 0.56 })] },
  { level: 2, name: 'Kết nối mạng nội bộ', ...L('very-easy'), targetMinutes: [1, 2],
    story: 'Các phân xưởng bị chia cắt. Bật sáng bảng tín hiệu để mạng nội bộ chạy lại.',
    challenges: [C.lights(1, 3, 'plus', { minPresses: 2, maxPresses: 2 })] },
  { level: 3, name: 'Khôi phục năng lượng', ...L('very-easy'), targetMinutes: [1, 3],
    story: 'Lưới điện chập chờn. Nối lại đường cáp để cấp điện cho các cụm máy.',
    challenges: [C.circuit(1, 4, 'classic', { sinks: 2, obstaclesMin: 0, obstaclesMax: 1, lockedPipeRatio: 0.35, minScrambleRatio: 0.55, maxEmptyRatio: 0.25, poolLevel: 1 })] },
  { level: 4, name: 'Kích hoạt tường lửa', ...L('easy'), targetMinutes: [2, 4],
    story: 'Tường lửa cần đúng mẫu tín hiệu. Tô đúng các ô để kích hoạt.',
    challenges: [C.nonogram(1, 6, { density: 58 })] },
  { level: 5, name: 'Khôi phục lưu trữ', ...L('easy'), targetMinutes: [2, 4],
    story: 'Kho dữ liệu quà tặng bị xáo trộn. Sắp xếp lại các ô lưu trữ cho cân bằng.',
    challenges: [C.grid(1, 6, 'binary', { givenRatio: 0.5 })] },
  { level: 6, name: 'Tăng tốc đường truyền', ...L('easy'), targetMinutes: [3, 5],
    story: 'Đường truyền quá tải trước giờ cao điểm. Tái cấu trúc luồng dữ liệu.',
    challenges: [C.circuit(1, 6, 'classic', { sinks: 4, obstaclesMin: 2, obstaclesMax: 4, lockedPipeRatio: 0.15, minScrambleRatio: 0.7, maxEmptyRatio: 0.15, minWaves: 2, maxFirstWaveRatio: 0.85, candidates: 3, leafSearchIterations: 800, poolLevel: 4 })] },
  { level: 7, name: 'Khôi phục Data Center', ...L('hard'), targetMinutes: [3, 5],
    story: 'Đêm Giáng sinh, Data Center trung tâm sập. Giải mã bản đồ để khởi động lại.',
    challenges: [C.nonogram(1, 8, { density: 55 })] },
  { level: 8, name: 'Giải cứu kho báu', ...L('very-hard'), targetMinutes: [5, 8],
    story: 'Kho báu Giáng sinh được khóa bởi lớp bảo vệ phức tạp nhất. Nối mạch trong bóng tối để giải cứu kho báu.',
    challenges: [C.circuit(1, 8, 'dark', { sinks: 6, obstaclesMin: 7, obstaclesMax: 10, minScrambleRatio: 0.85, maxEmptyRatio: 0.1, minWaves: 4, maxFirstWaveRatio: 0.62, candidates: 16, leafSearchIterations: 1200, maxAttempts: 500, poolLevel: 7 })] },
];

export function challengeDef(level: number, stage: number): ChallengeDef | undefined {
  return LEVELS.find((l) => l.level === level)?.challenges.find((c) => c.stage === stage);
}

export const TIER_LABEL: Record<Tier, string> = {
  LEGENDARY: 'Legendary',
  EPIC: 'Epic',
  RARE: 'Rare',
  COMMON: 'Common',
};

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

/**
 * 4 giải nổi bật hiển thị trên trang giới thiệu công khai (V2 §6) — đúng tên trong yêu cầu V2,
 * chỉ là lời giới thiệu, KHÔNG phải bảng quà (bảng quà đầy đủ chỉ hiển thị sau đăng nhập).
 */
export const TEASER_PRIZES = [
  { name: 'Cloud Platinum 2 vCPU - 2GB RAM - 30GB SSD FREE', title: 'Cloud Platinum', spec: '2 vCPU - 2GB RAM - 30GB SSD', highlight: 'FREE', icon: 'cloud' },
  { name: 'VPS AMD 2 vCPU - 2GB RAM - 30GB SSD FREE', title: 'VPS AMD', spec: '2 vCPU - 2GB RAM - 30GB SSD', highlight: 'FREE', icon: 'server' },
  { name: 'VPS Platinum 2 vCPU - 2GB RAM - 30GB SSD FREE', title: 'VPS Platinum', spec: '2 vCPU - 2GB RAM - 30GB SSD', highlight: 'FREE', icon: 'server' },
  { name: 'Voucher -88% / 70% / 60%', title: 'Voucher', spec: null, highlight: '-88% / 70% / 60%', icon: 'voucher' },
] as const;

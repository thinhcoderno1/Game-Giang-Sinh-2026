/**
 * Tham số kho dự phòng (fallback pool) của engine "Nối mạch" — 8 cấu hình kích thước/số máy chủ.
 * V2: các minigame circuit trong lib/campaign/definition.ts tham chiếu tới một cấu hình ở đây qua `params.poolLevel`
 * (cùng kích thước & số máy chủ) để dùng kho dự phòng khi generator không đạt ngưỡng độ khó.
 * Độ khó KHÔNG được thay đổi theo tồn kho, giá trị quà, điểm rủi ro hay lịch sử thắng của người chơi.
 */

/** Tăng khi đổi bất kỳ thông số sinh puzzle nào (lưu vào puzzle_instances.difficulty_version) */
export const DIFFICULTY_VERSION = 'difficulty-v4';

export interface GenParams {
  size: number;
  sinks: number;
  obstacles: [number, number];
  /** Tỷ lệ ô đường truyền bị khóa hướng (gợi ý) */
  lockedPipeRatio: number;
  /** Tỷ lệ tối thiểu ô xoay được bắt đầu sai hướng */
  minScrambleRatio: number;
  /** Tỷ lệ tối đa ô bị cắt tỉa thành ô trống */
  maxEmptyRatio: number;
  /** Độ sâu chuỗi suy luận tối thiểu (số vòng suy luận nối tiếp của solver) */
  minWaves: number;
  /** Tỷ lệ tối đa ô xoay được có thể suy ra ngay ở vòng đầu */
  maxFirstWaveRatio: number;
  /** Số ứng viên hợp lệ sinh ra để chọn bảng có điểm độ khó cao nhất */
  candidates: number;
  leafSearchIterations: number;
  maxAttempts: number;
}

const P = (
  size: number,
  sinks: number,
  obstacles: [number, number],
  t: Omit<GenParams, 'size' | 'sinks' | 'obstacles' | 'lockedPipeRatio'>,
): GenParams => ({ size, sinks, obstacles, lockedPipeRatio: 0, ...t });

/** Khóa = poolLevel (khớp khóa trong fallback-pool.json) */
export const LEVEL_PARAMS: Record<number, GenParams> = {
  1: P(4, 2, [0, 1], { minScrambleRatio: 0.7, maxEmptyRatio: 0.25, minWaves: 1, maxFirstWaveRatio: 1, candidates: 1, leafSearchIterations: 400, maxAttempts: 300 }),
  2: P(5, 3, [1, 2], { minScrambleRatio: 0.7, maxEmptyRatio: 0.2, minWaves: 2, maxFirstWaveRatio: 0.9, candidates: 2, leafSearchIterations: 600, maxAttempts: 300 }),
  3: P(5, 4, [2, 3], { minScrambleRatio: 0.75, maxEmptyRatio: 0.2, minWaves: 2, maxFirstWaveRatio: 0.85, candidates: 4, leafSearchIterations: 600, maxAttempts: 300 }),
  4: P(6, 4, [3, 5], { minScrambleRatio: 0.75, maxEmptyRatio: 0.15, minWaves: 3, maxFirstWaveRatio: 0.75, candidates: 6, leafSearchIterations: 800, maxAttempts: 300 }),
  5: P(6, 5, [4, 6], { minScrambleRatio: 0.8, maxEmptyRatio: 0.15, minWaves: 3, maxFirstWaveRatio: 0.7, candidates: 8, leafSearchIterations: 800, maxAttempts: 300 }),
  6: P(7, 5, [6, 8], { minScrambleRatio: 0.8, maxEmptyRatio: 0.12, minWaves: 3, maxFirstWaveRatio: 0.66, candidates: 12, leafSearchIterations: 1000, maxAttempts: 400 }),
  7: P(8, 6, [7, 10], { minScrambleRatio: 0.85, maxEmptyRatio: 0.1, minWaves: 4, maxFirstWaveRatio: 0.62, candidates: 16, leafSearchIterations: 1200, maxAttempts: 500 }),
  8: P(8, 7, [8, 12], { minScrambleRatio: 0.85, maxEmptyRatio: 0.1, minWaves: 4, maxFirstWaveRatio: 0.6, candidates: 20, leafSearchIterations: 1200, maxAttempts: 600 }),
};

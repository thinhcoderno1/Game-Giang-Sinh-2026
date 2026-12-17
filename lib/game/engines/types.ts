/**
 * Giao diện chung cho 4 game engine (V2). Thuần TypeScript, dùng chung client/server, KHÔNG chứa bí mật.
 *
 * Mọi engine biểu diễn trạng thái người chơi bằng một mảng số nguyên `state` dài `size*size`
 * (ý nghĩa từng ô tùy engine). Server chỉ nhận `state`, tự kiểm tra bằng `check()` — không tin client.
 * Bất kỳ trạng thái nào thỏa TOÀN BỘ luật đều được chấp nhận (không bắt buộc trùng lời giải của generator).
 */

export type EngineId = 'circuit' | 'lights' | 'grid' | 'nonogram';

/** Cấu hình một minigame (lấy từ ma trận thử thách trong lib/campaign/definition.ts) */
export interface ChallengeSpec {
  engine: EngineId;
  /** Biến thể cơ chế, ví dụ circuit: classic|dark · lights: plus|cross|ring3 · grid: binary|latin|futoshiki · nonogram: classic */
  variant: string;
  size: number;
  /** Tham số độ khó riêng của engine (số mục tiêu, tỷ lệ gợi ý, số lần bấm xáo trộn…) */
  params: Record<string, number>;
}

export interface GeneratedChallenge<P = unknown> {
  /** Dữ liệu gửi cho client (không chứa lời giải) */
  publicData: P;
  /** Một lời giải hợp lệ — CHỈ lưu server (dùng cho công cụ dev & kiểm thử) */
  solution: number[];
  /** Số đo độ khó (để thống kê / cân bằng) */
  metrics: Record<string, number | string>;
  source: 'generated' | 'fallback';
}

export interface CheckResult {
  solved: boolean;
  /** Phản hồi trung tính cho người chơi khi chưa đúng (không lộ lời giải) */
  feedback?: { code: string; message: string; count?: number };
}

export interface Engine<P = unknown> {
  id: EngineId;
  /** Sinh thử thách xác định theo seed (seed do server tạo bằng crypto). Phải luôn trả về thử thách CÓ lời giải. */
  generate(spec: ChallengeSpec, seed: string): GeneratedChallenge<P>;
  /** Trạng thái bắt đầu của người chơi */
  initialState(publicData: P): number[];
  /** Miền giá trị hợp lệ của state — server dùng để chặn input sai định dạng trước khi check */
  stateDomain(publicData: P): { length: number; min: number; max: number };
  /** Kiểm tra luật thắng. Thuần, xác định, dùng chung client (gợi ý trực quan) và server (quyết định) */
  check(publicData: P, state: readonly number[]): CheckResult;
  /** Kiểm tra cấu trúc publicData (server đọc lại từ DB / client nhận từ API) */
  isPublicData(x: unknown): x is P;
}

/** Tiện ích: state hợp lệ theo miền giá trị */
export function stateInDomain(state: unknown, d: { length: number; min: number; max: number }): state is number[] {
  return Array.isArray(state) && state.length === d.length && state.every((v) => Number.isInteger(v) && v >= d.min && v <= d.max);
}

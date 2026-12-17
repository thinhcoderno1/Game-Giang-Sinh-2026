import { Cable, Grid3x3, Power, ScanLine, type LucideIcon } from 'lucide-react';
import type { EngineId } from '@/lib/campaign/definition';

/** Nhãn của từng loại minigame (luật chơi dễ hiểu: components/game/HowTo.tsx) */
export const ENGINE_META: Record<EngineId, { label: string; icon: LucideIcon }> = {
  circuit: { label: 'Nối mạch', icon: Cable },
  lights: { label: 'Khởi động cụm máy', icon: Power },
  grid: { label: 'Điền lưới', icon: Grid3x3 },
  nonogram: { label: 'Khôi phục ảnh', icon: ScanLine },
};

/** Thao tác nâng cao (bàn phím/chuột) theo engine — phần phụ trong "Luật chơi" */
export function controlsHelp(engine: EngineId): string[] {
  switch (engine) {
    case 'circuit':
      return [
        'Chạm/nhấp một đoạn cáp để xoay 90° theo chiều kim đồng hồ. Chuột phải hoặc phím Q để xoay ngược.',
        'Ô có tia sét là nguồn; ô máy chủ là đích cần nhận tín hiệu. Ô có ổ khóa không xoay được; tường lửa không dẫn tín hiệu.',
        'Bàn phím: phím mũi tên để di chuyển, Enter/Space để xoay.',
      ];
    case 'lights':
      return ['Chạm/nhấp một máy để bấm. Bấm lại nhiều lần sẽ quay vòng trạng thái.', 'Bàn phím: phím mũi tên để di chuyển, Enter/Space để bấm.'];
    case 'grid':
      return [
        'Chạm/nhấp một ô để đổi giá trị lần lượt; ô gạch chân là gợi ý cố định.',
        'Bàn phím: phím mũi tên để di chuyển, gõ số để điền, Delete để xóa.',
        'Ô bị tô đỏ đang vi phạm luật — chỉ là gợi ý trực quan, máy chủ mới là bên chấm kết quả.',
      ];
    case 'nonogram':
      return [
        'Chọn chế độ chạm: Xoay vòng, Tô, hoặc Đánh dấu X cho ô chắc chắn trống.',
        'Dãy số bị gạch khi hàng/cột đó đã khớp gợi ý.',
        'Bàn phím: mũi tên di chuyển · F tô · X đánh dấu · Delete xóa.',
      ];
  }
}

export function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

const VERIFY_CODES = new Set(['EMAIL_NOT_VERIFIED', 'ACCOUNT_NOT_VERIFIED', 'PHONE_NOT_VERIFIED']);

/** Lỗi tài khoản chưa kích hoạt / chưa xác minh — hiển thị thông điệp server + hướng dẫn */
export function isVerificationError(code: string): boolean {
  return VERIFY_CODES.has(code);
}

export const VERIFY_GUIDE = 'Mở trang “Xác minh tài khoản” (menu tài khoản hoặc /xac-thuc-email) để xác minh bằng Google, rồi thử lại.';

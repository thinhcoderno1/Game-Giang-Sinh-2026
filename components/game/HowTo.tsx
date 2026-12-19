'use client';
import { useEffect, useRef } from 'react';
import { Lightbulb, Target } from 'lucide-react';
import type { EngineId } from '@/lib/campaign/definition';

/**
 * Hướng dẫn "Cách chơi" cho từng loại minigame — viết ngắn, câu đơn, ví dụ cụ thể để khách hiểu trong ~15 giây.
 * Cấu trúc cố định: Mục tiêu (1 câu) → Cách chơi (2–4 bước) → Mẹo (1 câu giúp bắt đầu).
 * Chỉ là nội dung hiển thị; máy chủ mới là bên chấm kết quả.
 */
export interface HowTo {
  goal: string;
  steps: string[];
  tip: string;
}

const HOW_TO: Record<string, HowTo> = {
  'circuit:classic': {
    goal: 'Xoay các đoạn dây để điện chạy từ cục pin ⚡ tới TẤT CẢ máy chủ.',
    steps: [
      'Chạm vào một đoạn dây để xoay nó 1/4 vòng. Chạm tiếp để xoay tiếp.',
      'Nối các đoạn dây liền nhau thành đường đi từ cục pin ⚡ tới từng máy chủ.',
      'Máy chủ chuyển màu xanh là đã có điện. Mọi máy chủ xanh, không còn chấm đỏ là thắng.',
    ],
    tip: 'Chấm đỏ là đầu dây đang hở — xoay cho khớp với dây bên cạnh. Đoạn có ổ khóa đã đúng sẵn, hãy bắt đầu từ đó. Đường điện không được khép thành vòng tròn.',
  },
  'circuit:dark': {
    goal: 'Xoay các đoạn dây để điện chạy từ cục pin ⚡ tới TẤT CẢ máy chủ.',
    steps: [
      'Chạm vào một đoạn dây để xoay nó 1/4 vòng.',
      'Màn thử thách: KHÔNG có chấm đỏ báo đầu dây hở — bạn tự quan sát.',
      'Mọi máy chủ xanh, không còn đầu dây hở, không có vòng tròn khép kín là thắng.',
    ],
    tip: 'Bắt đầu từ mép bảng: dây ở mép không được chĩa ra ngoài. Ô góc chỉ có một kiểu xoay hợp lệ.',
  },
  'lights:plus': {
    goal: 'Tắt hết các máy đang báo Lỗi.',
    steps: [
      'Chạm 1 máy: máy đó và 4 máy sát bên (trên, dưới, trái, phải) cùng đổi trạng thái.',
      'Máy đang Lỗi sẽ thành Tắt, máy đang Tắt sẽ thành Lỗi.',
      'Cả bảng không còn máy Lỗi là thắng.',
    ],
    tip: 'Thấy các ô Lỗi xếp thành hình dấu cộng ➕? Chạm đúng ô ở giữa. Bấm nhầm thì chạm lại đúng ô đó để hoàn tác.',
  },
  'lights:cross': {
    goal: 'Tắt hết các máy đang báo Lỗi.',
    steps: [
      'Chạm 1 máy: máy đó và 4 máy ở 4 góc chéo của nó cùng đổi trạng thái.',
      'Máy đang Lỗi sẽ thành Tắt, máy đang Tắt sẽ thành Lỗi.',
      'Cả bảng không còn máy Lỗi là thắng.',
    ],
    tip: 'Thấy các ô Lỗi xếp hình chữ ✕? Chạm ô ở giữa. Chạm lại đúng ô đó để hoàn tác.',
  },
  'lights:ring3': {
    goal: 'Đưa tất cả máy về trạng thái Tắt.',
    steps: [
      'Mỗi máy đổi theo vòng 3 trạng thái: Tắt → Chờ → Lỗi → Tắt.',
      'Chạm 1 máy: máy đó và 4 máy sát bên (trên, dưới, trái, phải) cùng tiến thêm 1 bước trong vòng.',
      'Tất cả máy về Tắt là thắng.',
    ],
    tip: 'Chạm 3 lần vào cùng một máy = như chưa chạm. Làm sạch từng hàng từ trên xuống: dùng máy ở hàng dưới để sửa hàng trên.',
  },
  'grid:latin': {
    goal: 'Điền số sao cho mỗi hàng và mỗi cột đều đủ các số, không số nào lặp lại.',
    steps: [
      'Bảng 3×3 dùng số 1–3, bảng 4×4 dùng số 1–4… (giống Sudoku mini).',
      'Chạm ô trống để đổi số: 1 → 2 → 3 … → trống. Số gạch chân là gợi ý có sẵn.',
      'Ô chuyển đỏ là đang trùng số — đổi lại. Đủ hết, không ô đỏ là thắng.',
    ],
    tip: 'Tìm hàng hoặc cột chỉ còn thiếu 1 ô: số còn thiếu chính là đáp án.',
  },
  'grid:binary': {
    goal: 'Điền 0 hoặc 1 vào mọi ô, đúng 3 luật dưới đây.',
    steps: [
      'Mỗi hàng và mỗi cột có số lượng 0 và 1 bằng nhau.',
      'Không có 3 số giống nhau đứng liền nhau (không có 000 hay 111).',
      'Không có 2 hàng (hoặc 2 cột) giống hệt nhau.',
      'Chạm ô trống để đổi: 0 → 1 → trống. Ô đỏ là đang sai luật.',
    ],
    tip: 'Thấy 2 số giống nhau đứng cạnh nhau (ví dụ 0 0)? Hai ô hai đầu chắc chắn là số còn lại (1).',
  },
  'grid:futoshiki': {
    goal: 'Điền số giống bảng số thường (mỗi hàng, mỗi cột đủ số, không lặp) và đúng mọi dấu > <.',
    steps: [
      'Dấu < hoặc > giữa 2 ô cho biết ô nào lớn hơn.',
      'Chạm ô trống để đổi số: 1 → 2 → … → trống.',
      'Ô chuyển đỏ là đang sai luật. Đủ hết, không ô đỏ là thắng.',
    ],
    tip: 'Ô lớn hơn một ô khác thì không thể là 1; ô nhỏ hơn thì không thể là số lớn nhất.',
  },
  'nonogram:classic': {
    goal: 'Tô đúng các ô để hiện ra bức ảnh bị ẩn.',
    steps: [
      'Số ở đầu mỗi hàng (và trên mỗi cột) cho biết các đoạn ô tô liền nhau dài bao nhiêu, theo đúng thứ tự.',
      'Ví dụ “3 1” = một đoạn 3 ô liền nhau, cách ít nhất 1 ô trống, rồi một đoạn 1 ô.',
      'Chạm ô để tô. Chọn “Đánh dấu X” để đánh dấu ô chắc chắn trống cho khỏi nhầm.',
      'Dãy số được gạch khi hàng/cột đó đã khớp. Khớp hết là thắng.',
    ],
    tip: 'Bắt đầu với hàng có số lớn nhất: hàng 5 ô ghi “5” là tô kín cả hàng.',
  },
};

export function howTo(engine: EngineId, variant: string): HowTo {
  return HOW_TO[`${engine}:${variant}`] ?? HOW_TO[`${engine}:classic`] ?? { goal: '', steps: [], tip: '' };
}

/** Nội dung Mục tiêu → Cách chơi → Mẹo (dùng trong panel Luật chơi và hộp thoại lần đầu) */
export function HowToContent({ engine, variant }: { engine: EngineId; variant: string }) {
  const h = howTo(engine, variant);
  return (
    <div className="space-y-3 text-sm">
      <p className="flex gap-2 font-semibold text-quest-ink">
        <Target size={18} className="mt-0.5 shrink-0 text-quest-amber" aria-hidden />
        <span>{h.goal}</span>
      </p>
      <ol className="g-howto-steps">
        {h.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <p className="flex gap-2 rounded-lg bg-quest-canvas p-2.5 text-quest-muted">
        <Lightbulb size={18} className="mt-0.5 shrink-0 text-quest-amber" aria-hidden />
        <span>
          <b className="text-quest-amber">Mẹo:</b> {h.tip}
        </span>
      </p>
    </div>
  );
}

const SEEN_KEY = 'dq_howto_seen_v1';

/** Đã xem hướng dẫn của loại minigame này chưa (lưu trên máy; bị chặn localStorage → coi như chưa xem) */
export function howToSeen(engine: EngineId, variant: string): boolean {
  try {
    const seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as unknown;
    return Array.isArray(seen) && seen.includes(`${engine}:${variant}`);
  } catch {
    return false;
  }
}

export function markHowToSeen(engine: EngineId, variant: string): void {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as unknown;
    const seen = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
    if (!seen.includes(`${engine}:${variant}`)) localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, `${engine}:${variant}`]));
  } catch {
    /* chế độ riêng tư — bỏ qua */
  }
}

/** Hộp thoại "Cách chơi" — tự mở lần đầu gặp một loại minigame; mở lại bằng nút "Cách chơi". */
export function HowToDialog({ engine, variant, name, onClose }: { engine: EngineId; variant: string; name: string; onClose: () => void }) {
  const okRef = useRef<HTMLButtonElement>(null);
  const closeFn = useRef(onClose);
  useEffect(() => {
    closeFn.current = onClose;
  });
  useEffect(() => {
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeFn.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="g-modal-backdrop" role="presentation" onClick={onClose}>
      <div className="g-modal rack" role="dialog" aria-modal="true" aria-labelledby="howto-title" onClick={(e) => e.stopPropagation()}>
        <p className="rack-label">Cách chơi</p>
        <h2 id="howto-title" className="mt-1 text-xl font-extrabold">
          {name}
        </h2>
        <div className="mt-3">
          <HowToContent engine={engine} variant={variant} />
        </div>
        <button ref={okRef} type="button" className="btn btn-primary mt-5 w-full" onClick={onClose}>
          Đã hiểu, chơi ngay
        </button>
      </div>
    </div>
  );
}

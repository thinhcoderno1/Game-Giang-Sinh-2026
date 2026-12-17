import type { CSSProperties } from 'react';

/**
 * Trang trí hero landing: hộp quà mở ra phần thưởng, voucher bay, bông tuyết xoay.
 * - Thuần CSS/SVG, không JavaScript, không ảnh ngoài (an toàn CSP), ẩn với trình đọc màn hình (aria-hidden).
 * - Nhãn phần thưởng CHỈ dùng quà có thật trong cơ cấu quà (lib/campaign/definition.ts) — không quảng cáo quà không tồn tại.
 * - Vị trí cố định (không ngẫu nhiên) để server/client render giống nhau.
 * - Tắt chuyển động khi người dùng bật "giảm chuyển động" (public.css).
 */

type Tier = 'legendary' | 'epic' | 'rare' | 'common';
interface GiftDef {
  label: string;
  tier: Tier;
  color: 'blue' | 'red' | 'gold' | 'snow';
}

/** Đối chiếu definition.ts (v3): FREE_CLOUD_PLATINUM, VPS_88, VPS_50_SSD10, FREE_VPS_AMD, VPS_70_1M, VPS_50_3M, FREE_VPS_PLATINUM */
const GIFTS: GiftDef[] = [
  { label: 'CLOUD PLATINUM FREE', tier: 'legendary', color: 'blue' },
  { label: 'MÃ 88%', tier: 'epic', color: 'red' },
  { label: '-50% +10GB SSD', tier: 'common', color: 'snow' },
  { label: 'VPS AMD FREE', tier: 'legendary', color: 'gold' },
  { label: 'MÃ 70%', tier: 'rare', color: 'blue' },
  { label: '-50% +3 THÁNG', tier: 'common', color: 'red' },
  { label: 'VPS PLATINUM FREE', tier: 'legendary', color: 'snow' },
];

/** Vị trí hộp quà trên desktop (% chiều ngang / dọc vùng hero). side quyết định nhãn mở về phía nào để không tràn mép màn hình. */
const GIFT_POS: { x: string; y: string; s: number; side: 'l' | 'r' | 'c' }[] = [
  { x: '6%', y: '22%', s: 86, side: 'l' },
  { x: '85%', y: '26%', s: 78, side: 'c' },
  { x: '14%', y: '52%', s: 64, side: 'c' },
  { x: '93%', y: '54%', s: 88, side: 'r' },
  { x: '4%', y: '82%', s: 74, side: 'l' },
  { x: '82%', y: '84%', s: 68, side: 'c' },
  { x: '13%', y: '92%', s: 56, side: 'c' },
];

const VOUCHERS: { x: string; y: string; w: number; tilt: number; tone: 'gold' | 'blue' | 'coral'; dur: number; delay: number; blur?: number; mobile?: boolean }[] = [
  { x: '15%', y: '8%', w: 84, tilt: -18, tone: 'gold', dur: 5.4, delay: -1.8, mobile: true },
  { x: '74%', y: '8%', w: 70, tilt: 16, tone: 'blue', dur: 6.1, delay: -3.2, mobile: true },
  { x: '23%', y: '74%', w: 62, tilt: 12, tone: 'coral', dur: 5.8, delay: -0.9, blur: 0.4 },
  { x: '73%', y: '64%', w: 92, tilt: -10, tone: 'gold', dur: 6.6, delay: -2.4 },
  { x: '94%', y: '8%', w: 58, tilt: 24, tone: 'coral', dur: 5.1, delay: -4.1, blur: 0.6, mobile: true },
  { x: '1%', y: '44%', w: 64, tilt: -26, tone: 'blue', dur: 6.9, delay: -1.2, blur: 0.5 },
];

const SNOWFLAKES: { x: string; y: string; s: number; dur: number; delay: number; o: number; rev?: boolean; mobile?: boolean }[] = [
  { x: '3%', y: '6%', s: 26, dur: 9, delay: -2, o: 0.7, mobile: true },
  { x: '17%', y: '32%', s: 16, dur: 7, delay: -5, o: 0.5, rev: true },
  { x: '31%', y: '4%', s: 20, dur: 11, delay: -1, o: 0.55, mobile: true },
  { x: '25%', y: '93%', s: 14, dur: 8, delay: -3, o: 0.45 },
  { x: '38%', y: '58%', s: 12, dur: 10, delay: -6, o: 0.35, rev: true },
  { x: '61%', y: '3%', s: 18, dur: 12, delay: -4, o: 0.5, rev: true, mobile: true },
  { x: '66%', y: '90%', s: 22, dur: 9, delay: -7, o: 0.55 },
  { x: '76%', y: '44%', s: 14, dur: 7.5, delay: -2.5, o: 0.45 },
  { x: '88%', y: '38%', s: 30, dur: 13, delay: -8, o: 0.6, rev: true, mobile: true },
  { x: '97%', y: '72%', s: 18, dur: 8.5, delay: -1.5, o: 0.5, mobile: true },
  { x: '9%', y: '64%', s: 22, dur: 10.5, delay: -3.5, o: 0.55, rev: true },
  { x: '55%', y: '96%', s: 12, dur: 6.5, delay: -0.5, o: 0.4 },
];

function Snowflake({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7" />
      <path d="m9.5 3.5 2.5 2 2.5-2M9.5 20.5l2.5-2 2.5 2M4 10.3l3.2-.3-1.3-2.9M20 13.7l-3.2.3 1.3 2.9M4 13.7l3.2.3-1.3 2.9M20 10.3l-3.2-.3 1.3-2.9" />
    </svg>
  );
}

function Gift({ g, i, size, side }: { g: GiftDef; i: number; size: number; side: 'l' | 'r' | 'c' }) {
  return (
    <span className={`hg hg--${g.color} hg-side-${side}`} style={{ '--s': `${size}px`, '--i': i } as CSSProperties}>
      <span className="hg-glow" />
      <span className="hg-box" />
      <span className="hg-lid">
        <span className="hg-bow" />
      </span>
      <span className={`hg-label hg-label--${g.tier}`}>{g.label}</span>
    </span>
  );
}

export function HeroDecor() {
  return (
    <div className="hd" aria-hidden>
      {/* ≥1280px: hộp quà rải hai bên nội dung */}
      <div className="hd-layer">
        {SNOWFLAKES.map((f, k) => (
          <span
            key={`f${k}`}
            className={`hd-flake${f.rev ? ' is-rev' : ''}${f.mobile ? ' is-mobile' : ''}`}
            style={{ left: f.x, top: f.y, opacity: f.o, '--dur': `${f.dur}s`, '--delay': `${f.delay}s` } as CSSProperties}
          >
            <Snowflake size={f.s} />
          </span>
        ))}
        {VOUCHERS.map((v, k) => (
          <span
            key={`v${k}`}
            className={`hd-voucher hd-voucher--${v.tone}${v.mobile ? ' is-mobile' : ''}`}
            style={{ left: v.x, top: v.y, '--w': `${v.w}px`, '--tilt': `${v.tilt}deg`, '--dur': `${v.dur}s`, '--delay': `${v.delay}s`, '--blur': `${v.blur ?? 0}px` } as CSSProperties}
          >
            <span className="hd-voucher-face">%</span>
          </span>
        ))}
        {/* Voucher bay ngang qua hero (chỉ desktop) */}
        <span className="hd-voucher hd-voucher--gold hd-voucher--cross" style={{ '--w': '76px', '--tilt': '-14deg', '--dur': '18s', '--delay': '-4s' } as CSSProperties}>
          <span className="hd-voucher-face">%</span>
        </span>
        <span className="hd-voucher hd-voucher--blue hd-voucher--cross is-alt" style={{ '--w': '60px', '--tilt': '18deg', '--dur': '22s', '--delay': '-13s' } as CSSProperties}>
          <span className="hd-voucher-face">%</span>
        </span>
        <div className="hd-gifts">
          {GIFTS.map((g, i) => {
            const p = GIFT_POS[i]!;
            return (
              <span key={g.label} className="hd-gift-pos" style={{ left: p.x, top: p.y }}>
                <Gift g={g} i={i} size={p.s} side={p.side} />
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Dưới 1280px: hàng 7 hộp quà nhỏ phía trên tiêu đề; nhãn lần lượt hiện ở giữa hàng */
export function HeroGiftRow() {
  return (
    <div className="hd-row" aria-hidden>
      {GIFTS.map((g, i) => (
        <Gift key={g.label} g={g} i={i} size={40} side="c" />
      ))}
    </div>
  );
}

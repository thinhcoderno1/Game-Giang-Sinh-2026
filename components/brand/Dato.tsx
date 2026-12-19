import { useId } from 'react';

/**
 * DATO — mascot chính thức của InterData. Hình học, bảng màu và các bộ mắt được PORT 1:1 từ component DATO gốc
 * (D:\a-project-video-claude\InterData_FlashSale_1212\src\components\Dato.tsx — xem BRAND_TOKENS.md).
 * Bản web: tư thế tĩnh (lấy đúng tham số tư thế của bản gốc ở trạng thái đã vào pose) + hoạt ảnh CSS nhẹ (thở, chớp mắt).
 * KHÔNG thêm miệng, KHÔNG đổi màu, KHÔNG vẽ mascot khác thay DATO.
 */
export type DatoKind = 'def' | 'happy' | 'hero' | 'surprised' | 'sad' | 'wink' | 'loading' | 'error' | 'love' | 'sleep';
export type DatoPose = 'idle' | 'hello' | 'happy' | 'hero' | 'point' | 'pointL' | 'present' | 'curious' | 'sad' | 'think';

const P = {
  ground: '#F3F5FA', main: '#1557F0', second: '#0E1626', accent: '#4FE3FF',
  deep: '#1344B3', steel: '#D3D6DC', seam: '#AEB2BA', hi: '#799EF4', visor: '#0F224A',
};
const S = (c: string) => ({ fill: c, stroke: P.second, strokeWidth: 4, strokeLinejoin: 'round' as const });
const K = { fill: 'none', stroke: P.accent, strokeWidth: 8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const F = { fill: P.accent };

interface PoseParams { y: number; head: number; hx: number; hy: number; aL: number; aR: number; ex: number; es: number }
const BASE: PoseParams = { y: 0, head: 0, hx: 0, hy: 0, aL: 8, aR: -8, ex: 0, es: 1 };

/** Tham số tư thế = hàm pose() của bản gốc tại e=1 (đã vào hẳn tư thế), bỏ thành phần dao động theo thời gian */
const POSES: Record<DatoPose, Partial<PoseParams>> = {
  idle: {},
  hello: { aR: -150, head: -4 },
  happy: { y: -10, aL: 50, aR: -50, head: -5 },
  hero: { y: -6, aR: -160, aL: 20, head: -4 },
  point: { aR: -92, aL: 14, head: -4, ex: 7 },
  pointL: { aL: 92, aR: -14, head: 4, ex: -7 },
  present: { aL: 60, aR: -60, y: -4, head: -3 },
  curious: { head: 7, hy: -2, aL: 14, aR: -112, es: 1.08 },
  think: { head: 7, hy: -2, aL: 14, aR: -112, es: 1.08 },
  sad: { y: 12, head: 7, hy: 9, hx: 4, aL: 2, aR: -2 },
};

function Eyes({ kind }: { kind: DatoKind }) {
  const pill = (x: number) => <rect x={x} y={176} width={26} height={44} rx={13} style={F} />;
  const heart = (x: number) => <path d={`M${x} 210 C${x - 20} 196 ${x - 10} 180 ${x} 192 C${x + 10} 180 ${x + 20} 196 ${x} 210 Z`} style={F} />;
  const sp = (x: number, a: number) => (
    <circle cx={x} cy={198} r={14} transform={`rotate(${a} ${x} 198)`} style={{ fill: 'none', stroke: P.accent, strokeWidth: 7, strokeDasharray: '44 44', strokeLinecap: 'round' }} />
  );
  switch (kind) {
    case 'happy': return <><path d="M160 206 Q173 182 186 206" style={K} /><path d="M214 206 Q227 182 240 206" style={K} /></>;
    case 'hero': return <><path d="M160 182 L186 194 L186 207 Q186 220 173 220 Q160 220 160 207 Z" style={F} /><path d="M240 182 L214 194 L214 207 Q214 220 227 220 Q240 220 240 207 Z" style={F} /></>;
    case 'surprised': return <><circle cx={173} cy={197} r={18} style={F} /><circle cx={227} cy={197} r={18} style={F} /></>;
    case 'sad': return <><path d="M160 196 L186 184 L186 210 Q186 220 173 220 Q160 220 160 210 Z" style={F} /><path d="M240 196 L214 184 L214 210 Q214 220 227 220 Q240 220 240 210 Z" style={F} /></>;
    case 'wink': return <>{pill(160)}<path d="M214 204 L227 192 L240 204" style={K} /></>;
    case 'loading': return <g className="dato-spin">{sp(173, 0)}{sp(227, 120)}</g>;
    case 'error': return <><path d="M163 188 L183 208 M183 188 L163 208" style={K} /><path d="M217 188 L237 208 M237 188 L217 208" style={K} /></>;
    case 'love': return <>{heart(173)}{heart(227)}</>;
    case 'sleep': return <><path d="M162 204 Q173 210 184 204" style={K} /><path d="M216 204 Q227 210 238 204" style={K} /></>;
    default: return <>{pill(160)}{pill(214)}</>;
  }
}

export function Dato({
  kind = 'def',
  pose = 'idle',
  size = 180,
  className = '',
  label = 'DATO — linh vật InterData',
  animate = true,
  glow = true,
}: {
  kind?: DatoKind;
  pose?: DatoPose;
  /** chiều cao hiển thị (px) */
  size?: number;
  className?: string;
  label?: string;
  animate?: boolean;
  glow?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const glowId = `dglow-${uid}`;
  const visId = `dvis-${uid}`;
  const p: PoseParams = { ...BASE, ...POSES[pose] };
  const blinkable = kind === 'def' || kind === 'hero' || kind === 'surprised' || kind === 'sad';

  const leg = (lx: number, k: number) => (
    <>
      <rect x={lx} y={420} width={34} height={100} rx={14} style={S(P.steel)} />
      <rect x={k} y={452} width={40} height={22} rx={8} style={S(P.main)} />
    </>
  );
  const tor = 'M130 300 Q200 284 270 300 L252 420 Q200 436 148 420 Z';
  const arm = (L: boolean, ang: number) => (
    <g transform={`rotate(${ang} ${L ? 118 : 282} 306)`}>
      <rect x={L ? 104 : 268} y={306} width={28} height={66} rx={12} style={S(P.steel)} />
      <circle cx={L ? 118 : 282} cy={446} r={20} style={S(P.ground)} />
      <path d={L ? 'M107 440 H129 M107 450 H129' : 'M271 440 H293 M271 450 H293'} style={{ stroke: P.seam, strokeWidth: 3.5, strokeLinecap: 'round' }} />
      <path d={L ? 'M98 366 L136 366 L132 428 Q118 434 104 428 Z' : 'M302 366 L264 366 L268 428 Q282 434 296 428 Z'} style={S(P.main)} />
      <rect x={L ? 108 : 272} y={382} width={20} height={5} rx={2.5} style={F} filter={`url(#${glowId})`} />
    </g>
  );
  const seam = { fill: 'none', stroke: P.seam, strokeWidth: 4, strokeLinecap: 'round' as const };
  const VB = { x: -80, y: -40, w: 560, h: 640 };
  const width = (size * VB.w) / VB.h;

  return (
    <span role="img" aria-label={label} className={`relative inline-block shrink-0 ${className}`} style={{ width, height: size }}>
      {glow && (
        <span
          aria-hidden
          className="absolute rounded-full"
          style={{ left: '8%', right: '8%', top: '18%', bottom: '4%', background: 'radial-gradient(closest-side, rgba(79,227,255,0.22), rgba(21,87,240,0.10) 55%, transparent)' }}
        />
      )}
      <svg viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} width={width} height={size} className="absolute inset-0 overflow-visible" aria-hidden>
        <defs>
          <filter id={glowId} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3.5" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <linearGradient id={visId} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.visor} /><stop offset="1" stopColor={P.second} /></linearGradient>
        </defs>
        <ellipse cx={200} cy={560} rx={112} ry={13} className={animate ? 'dato-shadow' : undefined} style={{ fill: '#000', opacity: 0.35, transformOrigin: '200px 560px' }} />
        <g className={animate ? 'dato-breathe' : undefined} style={{ transformOrigin: '200px 556px' }}>
          <g transform={`translate(0 ${p.y})`}>
            <g>
              <g className="dato-leg-left">
                {leg(152, 149)}
                <path d="M140 548 L140 520 Q140 506 154 506 L184 506 Q196 506 196 520 L196 548 Q196 556 188 556 L148 556 Q140 556 140 548Z" style={S(P.main)} />
                <path d="M144 542 H192" style={{ stroke: P.deep, strokeWidth: 4, strokeLinecap: 'round' }} />
              </g>
              <g className="dato-leg-right">
                {leg(214, 211)}
                <path d="M204 548 L204 520 Q204 506 216 506 L246 506 Q260 506 260 520 L260 548 Q260 556 252 556 L212 556 Q204 556 204 548Z" style={S(P.main)} />
                <path d="M208 542 H256" style={{ stroke: P.deep, strokeWidth: 4, strokeLinecap: 'round' }} />
              </g>
            </g>
            <rect x={184} y={266} width={32} height={32} rx={6} style={{ fill: P.second }} />
            <g>
              <path d={tor} style={{ fill: P.ground }} />
              <path d="M130 300 L148 420 Q158 424 168 426 L158 296 Q144 297 130 300 Z" style={{ fill: P.main }} />
              <path d="M270 300 L252 420 Q242 424 232 426 L242 296 Q256 297 270 300 Z" style={{ fill: P.main }} />
              <path d={tor} style={{ fill: 'none', stroke: P.second, strokeWidth: 4, strokeLinejoin: 'round' }} />
              <path d="M186 392 H214 M189 402 H211" style={seam} />
              <rect x={146} y={410} width={108} height={20} rx={8} style={{ fill: P.second }} />
              <rect x={188} y={407} width={24} height={26} rx={6} style={S(P.accent)} />
              <polygon points="200,320 226,335 226,365 200,380 174,365 174,335" style={S(P.main)} />
              <g filter={`url(#${glowId})`} className={animate ? 'dato-core' : undefined}>
                {[334, 346.5, 359].map((yy) => <rect key={yy} x={186} y={yy} width={28} height={7} rx={3.5} style={F} />)}
              </g>
            </g>
            {arm(true, p.aL)}
            {arm(false, p.aR)}
            <g>
              <ellipse cx={124} cy={306} rx={32} ry={26} style={S(P.main)} />
              <ellipse cx={276} cy={306} rx={32} ry={26} style={S(P.main)} />
              <path d="M102 298 Q116 286 136 288 M298 298 Q284 286 264 288" style={{ fill: 'none', stroke: P.hi, strokeWidth: 5, strokeLinecap: 'round' }} />
            </g>
            <g transform={`translate(${p.hx} ${p.hy}) rotate(${p.head} 200 280)`}>
              <path d="M122 150 L94 106 L144 128 Z" style={S(P.main)} />
              <path d="M278 150 L306 106 L256 128 Z" style={S(P.main)} />
              <rect x={96} y={176} width={22} height={58} rx={10} style={S(P.main)} />
              <rect x={282} y={176} width={22} height={58} rx={10} style={S(P.main)} />
              <g filter={`url(#${glowId})`}>
                <circle cx={107} cy={205} r={5} style={F} />
                <circle cx={293} cy={205} r={5} style={F} />
              </g>
              <rect x={110} y={104} width={180} height={172} rx={64} style={S(P.ground)} />
              <path d="M180 106 Q200 101 220 106 L215 134 Q200 130 185 134 Z" style={S(P.main)} />
              <path d="M172 262 H228" style={seam} />
              <rect x={128} y={146} width={144} height={102} rx={42} style={{ fill: `url(#${visId})`, stroke: P.second, strokeWidth: 4 }} />
              <path d="M148 166 Q160 156 182 156" style={{ fill: 'none', stroke: P.ground, strokeOpacity: 0.35, strokeWidth: 6, strokeLinecap: 'round' }} />
              <g filter={`url(#${glowId})`} transform={`translate(${200 + p.ex} 198) scale(${p.es}) translate(-200 -198)`}>
                <g className={animate && blinkable ? 'dato-blink' : undefined} style={{ transformOrigin: '200px 198px' }}>
                  <Eyes kind={kind} />
                </g>
              </g>
            </g>
          </g>
        </g>
      </svg>
    </span>
  );
}

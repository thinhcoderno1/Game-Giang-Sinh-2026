import type { MilestoneDef } from '@/lib/campaign/definition';

const PINES = [
  [250, 129, 0.42], [277, 116, 0.29], [623, 163, 0.64], [658, 168, 0.41],
  [84, 290, 0.62], [123, 303, 0.44], [308, 275, 0.54], [348, 272, 0.34],
  [560, 303, 0.54], [609, 318, 0.75], [79, 425, 0.79], [117, 431, 0.48],
  [576, 447, 0.63], [629, 448, 0.9], [666, 438, 0.51],
] as const;

function PineShape() {
  return (
    <>
      <path d="M-59 1C-51-6-39-7-31-6-14-16 0-11 9-8 32-10 51-5 60 2 30 13-29 14-59 1Z" fill="#b6d9fc" fillOpacity=".36" />
      <path d="M-51 0C-35-5-25-10-12-8 8-10 18-5 42-2 35 4 22 6 10 6-18 9-32 3-51 0Z" fill="#e9f7ff" />
      <ellipse rx="34" ry="5" cy="1" fill="#15416d" fillOpacity=".3" />
      <path d="M-5-25H5L7-2Q0 3-7-2Z" fill="#77533d" />
      <path d="M0-120C-5-104-14-91-23-83Q-15-81-11-83-23-66-33-58-26-55-20-57-34-37-45-28-31-19-14-24-4-17 7-22 28-17 45-29 32-39 23-56 27-53 34-57 21-70 13-83 19-80 24-84 10-99 0-120Z" fill="#075446" />
      <path d="M0-120C-5-104-14-91-23-83Q-15-81-11-83-23-66-33-58-26-55-20-57-34-37-45-28-31-19-14-24-5-20 1-20-7-32 3-40-1-52 5-63-1-70 5-83 0-95 0-120Z" fill="#17836e" />
      <path d="M0-120Q-7-100-20-87-14-84-8-90-3-83 3-89 11-86 19-89 5-105 0-120ZM-12-80Q-20-67-33-58-22-55-14-61-10-56-4-61 2-64 8-60 16-58 22-65 12-70 7-78-5-73-12-80ZM-18-54Q-32-38-43-30-31-25-22-32-16-36-9-30-3-26 7-33 19-29 25-36 16-40 9-49-6-44-18-54Z" fill="#e4f7ff" />
      <path d="M0-120Q-7-100-20-87-14-84-8-90-3-83 3-89 6-90 9-89 1-102 0-120ZM-12-80Q-20-67-33-58-22-55-14-61-10-56-4-61-9-68-12-80ZM-18-54Q-32-38-43-30-31-25-22-32-16-36-9-30-12-42-18-54Z" fill="#fff" />
    </>
  );
}

export function JourneyPines() {
  return PINES.map(([x, y, scale], index) => (
    <g key={x} transform={`translate(${x} ${y}) scale(${index % 2 ? -scale : scale} ${scale})`}>
      <PineShape />
    </g>
  ));
}

export function JourneyPine() {
  return (
    <svg viewBox="-60 -124 120 140" aria-hidden="true">
      <PineShape />
    </svg>
  );
}

const GIFT_COLORS: Record<MilestoneDef['key'], readonly [string, string, string, string]> = {
  BRONZE: ['#de424b', '#9d263e', '#ff7370', '#ffe0a0'],
  SILVER: ['#348be9', '#2553ac', '#67c1ff', '#d6f7ff'],
  GOLD: ['#ef8a29', '#ad531e', '#ffc760', '#fff0be'],
  DIAMOND: ['#229e76', '#11614f', '#54cf9e', '#ecffd8'],
  LEGENDARY: ['#ce375c', '#892f68', '#ff718b', '#ffe098'],
};

export function JourneyGift({ tone }: { tone: MilestoneDef['key'] }) {
  const [front, side, lid, ribbon] = GIFT_COLORS[tone];
  return (
    <svg className="pl-journey-gift" viewBox="0 0 72 63">
      <ellipse cx="37" cy="55" rx="32" ry="6" fill="#183e69" fillOpacity=".33" />
      <path d="M8 29 42 36V58L8 49ZM42 36 65 24V46L42 58Z" fill={front} />
      <path d="M42 36 65 24V46L42 58Z" fill={side} />
      <path d="M5 23 30 12 68 20 42 33Z" fill={lid} />
      <path d="M5 23 42 33V41L5 31Z" fill={front} />
      <path d="M42 33 68 20V28L42 41Z" fill={side} />
      <path d="M19 17 54 28V52L49 55V30L13 20ZM52 17 27 30V54L20 52V28L46 15Z" fill={ribbon} />
      <path d="M34 22C19 22 13 17 16 12 19 6 29 14 34 22ZM34 22C44 21 52 13 47 8 42 4 35 12 34 22ZM34 22 23 24M34 22 45 26" fill="none" stroke={ribbon} strokeWidth="3.25" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="34" cy="21" r="2.8" fill={ribbon} />
    </svg>
  );
}

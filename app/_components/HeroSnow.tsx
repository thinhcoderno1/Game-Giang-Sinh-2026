import { Snowflake } from 'lucide-react';
import { useId } from 'react';

// [Vị trí ngang (%), kích thước (px), thời gian rơi (giây), độ trễ (giây)]
const PARTICLES = [
  [4, 3, 14, -7],
  [15, 4, 18, -3],
  [27, 12, 20, -15],
  [36, 2, 16, -9],
  [48, 4, 17, -13],
  [61, 3, 15, -2],
  [72, 13, 21, -8],
  [84, 3, 16, -12],
  [94, 4, 19, -5],
  [9, 2, 15, -12],
  [21, 3, 18, -9],
  [41, 11, 22, -4],
  [55, 2, 14, -6],
  [67, 4, 19, -15],
  [79, 3, 14, -1],
  [89, 14, 23, -17],
] as const;

export function HeroSnow() {
  return (
    <div className="pl-hero-snow" aria-hidden="true">
      {PARTICLES.map(([left, size, duration, delay]) => (
        <span
          className="pl-hero-snow-particle"
          key={left}
          style={{ left: `${left}%`, width: size, height: size, animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
        >
          {size > 4 && <Snowflake size={size} strokeWidth={1.65} />}
        </span>
      ))}
    </div>
  );
}

export function HeroSnowbank() {
  const depth = useId();
  const surface = useId();
  const foreground = useId();

  return (
    <svg className="pl-hero-snowbank" viewBox="0 0 1440 144" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={depth} x2="0" y2="1">
          <stop stopColor="#e7f6ff" />
          <stop offset=".58" stopColor="#c6e0f7" />
          <stop offset="1" stopColor="#deeffd" />
        </linearGradient>
        <linearGradient id={surface} x2="0" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".66" stopColor="#e1effd" />
          <stop offset="1" stopColor="var(--christmas-snow-surface)" />
        </linearGradient>
        <linearGradient id={foreground} x2="0" y2="1">
          <stop stopColor="#f0f7ff" />
          <stop offset="1" stopColor="var(--christmas-snow-surface)" />
        </linearGradient>
      </defs>
      <path d="M0 52C95 27 183 46 259 69S412 86 493 72 618 30 705 43 820 79 921 65 1050 19 1164 27 1324 82 1440 41V144H0Z" fill={`url(#${depth})`} />
      <path d="M0 70C100 52 166 60 223 81S339 102 410 95 536 60 613 64 716 98 813 87 949 75 1026 55 1163 46 1238 66 1350 86 1440 63V144H0Z" fill="#aecdec" fillOpacity=".43" />
      <path d="M0 82C91 70 133 93 214 101S366 99 439 88 546 81 625 93 743 111 822 96 892 75 969 79 1093 108 1173 97 1317 88 1440 100V144H0Z" fill={`url(#${surface})`} />
      <path d="M0 113C112 100 180 123 266 122S413 101 496 109 638 131 743 120 867 101 949 113 1115 129 1192 116 1333 109 1440 119V144H0Z" fill={`url(#${foreground})`} />
      <path d="M88 102q31 2 60 9m165-5q46-2 89-10m99 18q49 1 80 8m335-12q30-3 63 0m151 7q34-1 69-8" fill="none" stroke="#fff" strokeOpacity=".82" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

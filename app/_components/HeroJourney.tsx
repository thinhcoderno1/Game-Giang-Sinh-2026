'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Flag } from 'lucide-react';
import { JourneyGift, JourneyPines } from '@/app/_components/HeroJourneyArt';
import { Dato } from '@/components/brand/Dato';
import { MILESTONES, POINTS } from '@/lib/campaign/definition';

type Point = readonly [x: number, y: number];
type Stop = { at: Point; via: readonly [Point, Point]; gift?: Point };

const WIDTH = 690;
const HEIGHT = 500;
const START = [141, 468] as const;
const STOPS: readonly Stop[] = [
  { at: [278, 430], via: [[175, 445], [224, 439]], gift: [351, 386] },
  { at: [500, 389], via: [[383, 411], [476, 416]] },
  { at: [411, 320], via: [[528, 357], [474, 333]], gift: [489, 281] },
  { at: [226, 287], via: [[347, 307], [261, 312]] },
  { at: [202, 222], via: [[191, 262], [180, 242]], gift: [122, 196] },
  { at: [337, 177], via: [[232, 195], [283, 188]], gift: [322, 115] },
  { at: [470, 138], via: [[392, 166], [457, 157]] },
  { at: [473, 77], via: [[486, 118], [492, 98]], gift: [580, 71] },
];
const ROUTE_START = `M ${START.join(' ')}`;
const ROUTE_SEGMENTS = STOPS.map(({ via, at }) => `C ${via[0].join(' ')} ${via[1].join(' ')} ${at.join(' ')}`);
const ROUTE = [ROUTE_START, ...ROUTE_SEGMENTS].join(' ');
const WALK_MS = 6600;
const FINISH_MS = 940;
const FADE_MS = 220;
const LOOP_MS = WALK_MS + FINISH_MS;
const VISIBLE_FRACTION = 0.35;

function position(x: number, y: number) {
  return { left: `${x / WIDTH * 100}%`, top: `${y / HEIGHT * 100}%` };
}

// Offset the edges from the same curve that DATO follows, narrowing toward the top.
function buildTrail() {
  const left: string[] = [];
  const right: string[] = [];
  let from: Point = START;
  for (const { at, via: [lead, tail] } of STOPS) {
    for (let sample = 0; sample < 16; sample++) {
      const t = sample / 15;
      const s = 1 - t;
      const x = s ** 3 * from[0] + 3 * s ** 2 * t * lead[0] + 3 * s * t ** 2 * tail[0] + t ** 3 * at[0];
      const y = s ** 3 * from[1] + 3 * s ** 2 * t * lead[1] + 3 * s * t ** 2 * tail[1] + t ** 3 * at[1];
      const dx = s ** 2 * (lead[0] - from[0]) + 2 * s * t * (tail[0] - lead[0]) + t ** 2 * (at[0] - tail[0]);
      const dy = s ** 2 * (lead[1] - from[1]) + 2 * s * t * (tail[1] - lead[1]) + t ** 2 * (at[1] - tail[1]);
      const scale = (7 + 16 * (y / HEIGHT) ** 1.6) / Math.hypot(dx, dy);
      left.push(`${(x - dy * scale).toFixed(1)} ${(y + dx * scale).toFixed(1)}`);
      right.push(`${(x + dy * scale).toFixed(1)} ${(y - dx * scale).toFixed(1)}`);
    }
    from = at;
  }
  return `M ${left.join(' L ')} L ${right.reverse().join(' L ')} Z`;
}

const TRAIL = buildTrail();
const REWARDS_BY_LEVEL = new Map(MILESTONES.map((milestone) => [milestone.points / POINTS.challengeComplete, milestone]));

export function HeroJourney() {
  const gradientId = useId();
  const board = useRef<HTMLDivElement>(null);
  const route = useRef<SVGPathElement>(null);
  const traveled = useRef<SVGPathElement>(null);
  const mascot = useRef<HTMLDivElement>(null);
  const [reached, setReached] = useState(0);

  useEffect(() => {
    const boardElement = board.current;
    const routeElement = route.current;
    const traveledElement = traveled.current;
    const mascotElement = mascot.current;
    if (!boardElement || !routeElement || !traveledElement || !mascotElement) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const length = routeElement.getTotalLength();
    const measuringPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    let measuredRoute = ROUTE_START;
    const stageDistances = ROUTE_SEGMENTS.map((segment, index) => {
      measuredRoute += ` ${segment}`;
      measuringPath.setAttribute('d', measuredRoute);
      return index === STOPS.length - 1 ? length : measuringPath.getTotalLength();
    });

    let frame = 0;
    let elapsed = 0;
    let previousFrame: number | undefined;
    let visible = false;
    let lastStage = 0;

    const draw = (distance: number, opacity: number, walking: boolean) => {
      const { x, y } = routeElement.getPointAtLength(distance);
      const next = routeElement.getPointAtLength(Math.min(distance + 4, length));
      mascotElement.style.left = `${x / WIDTH * 100}%`;
      mascotElement.style.top = `${y / HEIGHT * 100}%`;
      mascotElement.style.opacity = String(opacity);
      mascotElement.style.setProperty('--dato-scale', (0.70 + y / HEIGHT * 0.30).toFixed(3));
      mascotElement.style.setProperty('--dato-lean', `${next.x - x}deg`);
      if (mascotElement.dataset.walking !== String(walking)) mascotElement.dataset.walking = String(walking);
      traveledElement.style.strokeDashoffset = String(100 * (1 - distance / length));
    };

    function tick(now: number) {
      elapsed += now - (previousFrame ?? now);
      previousFrame = now;
      const phase = elapsed % LOOP_MS;
      const walking = phase < WALK_MS;
      const distance = length * Math.min(phase / WALK_MS, 1);
      const fadeIn = elapsed < LOOP_MS ? 1 : Math.min(phase / FADE_MS, 1);
      const fadeOut = Math.min((LOOP_MS - phase) / FADE_MS, 1);
      draw(distance, Math.min(fadeIn, fadeOut), walking);
      const stage = stageDistances.filter((target) => distance >= target).length;
      if (lastStage !== stage) {
        lastStage = stage;
        setReached(stage);
      }
      frame = requestAnimationFrame(tick);
    }

    const syncAnimation = () => {
      cancelAnimationFrame(frame);
      previousFrame = undefined;
      if (visible && !motion.matches && !document.hidden) frame = requestAnimationFrame(tick);
      else mascotElement.dataset.walking = 'false';
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry && entry.intersectionRatio >= VISIBLE_FRACTION;
      syncAnimation();
    }, { threshold: VISIBLE_FRACTION });

    const onMotionChange = () => {
      if (motion.matches) {
        elapsed = 0;
        lastStage = 0;
        draw(0, 1, false);
        setReached(0);
      }
      syncAnimation();
    };

    draw(0, 1, false);
    observer.observe(boardElement);
    motion.addEventListener('change', onMotionChange);
    document.addEventListener('visibilitychange', syncAnimation);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', syncAnimation);
    };
  }, []);

  return (
    <figure className="pl-journey" aria-label="Đường tuyết chữ S của DATO">
      <div className="pl-journey-board" style={{ aspectRatio: WIDTH / HEIGHT }} ref={board} aria-hidden>
        <svg className="pl-journey-route" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
          <defs>
            <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="84" y1="468" x2="523" y2="74">
              <stop stopColor="#effbff" />
              <stop offset=".52" stopColor="#d4eeff" />
              <stop offset="1" stopColor="#f3fbff" />
            </linearGradient>
          </defs>
          <JourneyPines />
          <path className="pl-journey-trail-shadow" d={TRAIL} />
          <path d={TRAIL} fill={`url(#${gradientId})`} />
          {STOPS.map(({ at, gift }) => gift && (
            <path
              key={at[0]}
              className="pl-journey-gift-branch"
              d={`M ${at[0]} ${at[1]} Q ${(at[0] + gift[0]) / 2} ${at[1] - 15} ${gift[0]} ${gift[1] - 5}`}
            />
          ))}
          <path className="pl-journey-track" d={ROUTE} ref={route} />
          <path className="pl-journey-dashes" d={ROUTE} />
          <path className="pl-journey-traveled" d={ROUTE} pathLength="100" ref={traveled} />
        </svg>

        <div className="pl-journey-stop pl-journey-start">
          <span className="pl-journey-number" style={position(...START)}><Flag size={16} /></span>
          <span className="pl-journey-label pl-journey-start-label" style={position(149, 492)}>Bắt đầu</span>
        </div>
        {STOPS.map(({ at, gift }, index) => {
          const level = index + 1;
          const reward = REWARDS_BY_LEVEL.get(level);
          const final = reward?.requiresAllLevels;
          return (
            <div
              className={`pl-journey-stop${final ? ' pl-journey-finish' : ''}`}
              data-reward={reward?.key}
              data-reached={reached >= level}
              key={level}
            >
              <span className="pl-journey-number" style={position(...at)}>{level}</span>
              {reward && gift && (
                <span className="pl-journey-reward" style={position(...gift)}>
                  <JourneyGift tone={reward.key} />
                  <span className="pl-journey-label">
                    {final && <b>Kho quà cuối</b>}
                    <span>{reward.points} điểm</span>
                  </span>
                </span>
              )}
            </div>
          );
        })}
        <div className="pl-journey-dato" style={position(...START)} ref={mascot}>
          <Dato kind="def" size={136} animate={false} glow={false} label="" />
        </div>
      </div>

      <figcaption className="sr-only">
        Các mốc thưởng lần lượt là {MILESTONES.map(({ points }) => points).join(', ')} điểm.
      </figcaption>
    </figure>
  );
}

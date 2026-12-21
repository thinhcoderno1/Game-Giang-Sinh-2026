'use client';
/**
 * Âm thanh TỔNG HỢP bằng Web Audio API (do code tạo, không dùng file ghi âm / file có bản quyền).
 * - Tự phát nhạc nền khi trình duyệt cho phép, dùng chung trình phát giữa các trang.
 * - Lưu âm lượng và trạng thái hiệu ứng trong localStorage (`dq_sound_v2`).
 * - Lập lịch theo AudioContext.currentTime, có chế độ giảm âm lượng khi đang giải đố.
 * - Không có AudioContext → mọi hàm là no-op im lặng.
 */
import {
  collectDue,
  midiToFreq,
  mulberry32,
  renderJingleBells,
  type DueEvent,
  type RenderedSong,
  type SchedulerState,
} from './music';

export type Sfx =
  | 'rotate'
  | 'connect' // bí danh cũ (giữ tương thích): tiếng chuông "nối mạch"
  | 'toggle'
  | 'fill'
  | 'mark'
  | 'select'
  | 'error'
  | 'solve'
  | 'level'
  | 'points'
  | 'milestone'
  | 'extraRun'
  | 'open'
  | 'legendary'
  | 'epic'
  | 'rare'
  | 'common';

export interface SoundPrefs {
  sfx: boolean;
  /** 5..100 */
  musicVolume: number;
  /** 0..100 */
  sfxVolume: number;
}

// ───────────────────────────── Prefs (logic thuần, test được) ─────────────────────────────

export const PREFS_KEY = 'dq_sound_v2';
export const LEGACY_PREFS_KEY = 'dq_sound_v1';
export const MIN_MUSIC_VOLUME = 5;
export const DEFAULT_PREFS: Readonly<SoundPrefs> = { sfx: true, musicVolume: 45, sfxVolume: 70 };
/** Khi đang giải đố, nhạc nền còn 55% âm lượng đã đặt */
export const FOCUS_DUCK = 0.55;
export const SFX_THROTTLE_MS = 40;
const MUSIC_FADE_IN_SEC = 0.5;

export function clampVolume(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.round(Math.min(100, Math.max(0, v)));
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** Đọc ưu tiên v2, giữ cài đặt hiệu ứng từ v1 và bỏ trạng thái tắt nhạc kiểu cũ. */
export function normalizePrefs(v2: unknown, v1?: unknown): SoundPrefs {
  const src = asRecord(v2) ?? asRecord(v1) ?? {};
  const musicVolume = clampVolume(src.musicVolume, DEFAULT_PREFS.musicVolume);
  return {
    sfx: typeof src.sfx === 'boolean' ? src.sfx : DEFAULT_PREFS.sfx,
    musicVolume: musicVolume === 0 ? DEFAULT_PREFS.musicVolume : Math.max(MIN_MUSIC_VOLUME, musicVolume),
    sfxVolume: clampVolume(src.sfxVolume, DEFAULT_PREFS.sfxVolume),
  };
}

/** Thang âm lượng gần với cảm nhận tai người (0..100 → 0..1) */
export function volumeToGain(v: number): number {
  const x = clampVolume(v, 0) / 100;
  return x <= 0 ? 0 : Math.pow(x, 1.5);
}

export function musicTargetGain(prefs: SoundPrefs, focused: boolean): number {
  return volumeToGain(prefs.musicVolume) * (focused ? FOCUS_DUCK : 1);
}

export function shouldThrottle(lastMs: number | undefined, nowMs: number, windowMs = SFX_THROTTLE_MS): boolean {
  return lastMs !== undefined && nowMs - lastMs < windowMs;
}

function parseJson(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

const listeners = new Set<(p: SoundPrefs) => void>();
let snapshot: SoundPrefs | null = null;

export function getPrefs(): SoundPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    return normalizePrefs(parseJson(localStorage.getItem(PREFS_KEY)), parseJson(localStorage.getItem(LEGACY_PREFS_KEY)));
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

/** Snapshot ổn định cho useSyncExternalStore */
export function getPrefsSnapshot(): SoundPrefs {
  if (!snapshot) snapshot = getPrefs();
  return snapshot;
}

export function setPrefs(next: Partial<SoundPrefs>): SoundPrefs {
  const p = normalizePrefs({ ...getPrefsSnapshot(), ...next });
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* localStorage bị chặn (chế độ riêng tư) — vẫn áp dụng trong phiên */
  }
  snapshot = p;
  listeners.forEach((l) => l(p));
  applyPrefs(p);
  return p;
}

export function subscribe(fn: (p: SoundPrefs) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

// ───────────────────────────── Đồ thị âm thanh ─────────────────────────────

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sfxBus: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let focused = false;
const lastPlayed = new Map<Sfx, number>();
const musicListeners = new Set<() => void>();

export function subscribeMusicStatus(listener: () => void): () => void {
  musicListeners.add(listener);
  return () => { musicListeners.delete(listener); };
}

export function getMusicStatus(): 'unavailable' | 'waiting' | 'playing' {
  if (!ctx || ctx.state === 'closed') return 'unavailable';
  return ctx.state === 'running' && player ? 'playing' : 'waiting';
}

function ensureCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
    // Compressor nhẹ chống vỡ tiếng khi nhiều âm chồng nhau (ví dụ hiệu ứng huyền thoại)
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.2;
    comp.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = volumeToGain(getPrefsSnapshot().sfxVolume);
    sfxBus.connect(master);
    noiseBuf = makeNoise(ctx);
    const c = ctx;
    c.addEventListener('statechange', () => {
      if (!document.hidden) startMusic(c);
      musicListeners.forEach((listener) => listener());
    });
    musicListeners.forEach((listener) => listener());
  }
  return ctx;
}

function makeNoise(c: AudioContext): AudioBuffer {
  const len = Math.floor(c.sampleRate * 1);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  const rand = mulberry32(2026);
  for (let i = 0; i < len; i++) data[i] = rand() * 2 - 1;
  return buf;
}

/** Đổi giá trị AudioParam mượt mà, kể cả khi đang có fade được lên lịch */
function glideTo(param: AudioParam, target: number, timeConstant: number): void {
  if (!ctx) return;
  const now = ctx.currentTime;
  const p = param as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam };
  if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(now);
  else {
    const cur = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(cur, now);
  }
  param.setTargetAtTime(target, now, timeConstant);
}

function applyPrefs(p: SoundPrefs): void {
  if (sfxBus) glideTo(sfxBus.gain, volumeToGain(p.sfxVolume), 0.04);
  if (player) glideTo(player.out.gain, musicTargetGain(p, focused), 0.05);
}

// ───────────────────────────── Khối tổng hợp âm ─────────────────────────────

interface VoiceOpts {
  type?: OscillatorType;
  attack?: number;
  glideTo?: number;
  detune?: number;
  /** 'exp' = tắt dần kiểu chuông; 'sustain' = giữ rồi nhả (pad) */
  shape?: 'exp' | 'sustain';
  release?: number;
}

function voice(freq: number, start: number, dur: number, peak: number, dest: AudioNode, o: VoiceOpts = {}): void {
  if (!ctx || peak <= 0) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, start);
  if (o.glideTo) osc.frequency.exponentialRampToValueAtTime(o.glideTo, start + dur);
  if (o.detune) osc.detune.setValueAtTime(o.detune, start);
  const attack = o.attack ?? 0.005;
  g.gain.setValueAtTime(0.0001, start);
  let end: number;
  if (o.shape === 'sustain') {
    const rel = o.release ?? 0.4;
    g.gain.linearRampToValueAtTime(peak, start + attack);
    g.gain.setValueAtTime(peak, start + Math.max(attack, dur));
    g.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(attack, dur) + rel);
    end = start + Math.max(attack, dur) + rel;
  } else {
    g.gain.exponentialRampToValueAtTime(peak, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(attack + 0.01, dur));
    end = start + Math.max(attack + 0.01, dur);
  }
  osc.connect(g);
  g.connect(dest);
  osc.start(start);
  osc.stop(end + 0.03);
  osc.onended = () => {
    osc.disconnect();
    g.disconnect();
  };
}

/** Chuông Giáng sinh: cơ bản + bội âm nhỏ tắt nhanh hơn */
function bell(freq: number, start: number, dur: number, gain: number, dest: AudioNode): void {
  voice(freq, start, dur, gain, dest);
  voice(freq * 2, start, dur * 0.55, gain * 0.3, dest);
  voice(freq * 3, start, dur * 0.25, gain * 0.1, dest);
}

/** Tiếng nhạc chuông glockenspiel (bội âm không hòa âm 2.76) */
function glock(freq: number, start: number, dur: number, gain: number, dest: AudioNode): void {
  voice(freq, start, dur, gain, dest);
  voice(freq * 2.76, start, dur * 0.35, gain * 0.22, dest);
}

/** Một "tiếng lắc" chuông xe tuần lộc: noise lọc dải cao, rất ngắn */
function jingle(start: number, gain: number, dest: AudioNode, len = 0.12): void {
  if (!ctx || !noiseBuf || gain <= 0) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 7200;
  bp.Q.value = 1.4;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 4500;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, start + len);
  src.connect(bp);
  bp.connect(hp);
  hp.connect(g);
  g.connect(dest);
  const offset = (start * 7.3) % 0.8; // mỗi tiếng lấy đoạn noise khác nhau
  src.start(start, offset, len + 0.02);
  src.onended = () => {
    src.disconnect();
    bp.disconnect();
    hp.disconnect();
    g.disconnect();
  };
}

function sleighShake(start: number, dur: number, gain: number, dest: AudioNode): void {
  const n = Math.max(2, Math.round(dur / 0.07));
  for (let i = 0; i < n; i++) jingle(start + i * (dur / n), gain * (i % 2 === 0 ? 1 : 0.6), dest, 0.09);
}

function snare(start: number, level: number, dest: AudioNode): void {
  if (!ctx || !noiseBuf) return;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuf;
  const body = ctx.createBiquadFilter();
  body.type = 'bandpass';
  body.frequency.value = 2300;
  body.Q.value = 0.8;
  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.linearRampToValueAtTime(0.118 * level, start + 0.006);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);
  source.connect(body);
  body.connect(envelope);
  envelope.connect(dest);
  source.start(start, (start * 7.3) % 0.8, 0.14);
  source.onended = () => {
    source.disconnect();
    body.disconnect();
    envelope.disconnect();
  };
  voice(176, start, 0.09, 0.031 * level, dest, { type: 'triangle', glideTo: 113 });
}

function noiseSweep(start: number, dur: number, from: number, to: number, gain: number, dest: AudioNode): void {
  if (!ctx || !noiseBuf) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 2;
  bp.frequency.setValueAtTime(from, start);
  bp.frequency.exponentialRampToValueAtTime(to, start + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + dur * 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(start);
  src.stop(start + dur + 0.02);
  src.onended = () => {
    src.disconnect();
    bp.disconnect();
    g.disconnect();
  };
}

function lowpass(freq: number, dest: AudioNode, lifetimeSec: number): BiquadFilterNode | null {
  if (!ctx) return null;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  f.Q.value = 0.5;
  f.connect(dest);
  setTimeout(() => f.disconnect(), (lifetimeSec + 0.5) * 1000);
  return f;
}

const N = (name: number) => midiToFreq(name);
// Một số nốt hay dùng (MIDI)
const C4 = 60, E4 = 64, G4 = 67, C5 = 72, D5 = 74, E5 = 76, G5 = 79, A5 = 81, B5 = 83, C6 = 84, D6 = 86, E6 = 88, G6 = 91, C7 = 96;

// ───────────────────────────── Hiệu ứng (SFX) ─────────────────────────────

export function play(name: Sfx): void {
  const prefs = getPrefsSnapshot();
  if (!prefs.sfx || prefs.sfxVolume <= 0) return;
  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (shouldThrottle(lastPlayed.get(name), nowMs)) return;
  lastPlayed.set(name, nowMs);
  const c = ensureCtx();
  if (!c || !sfxBus) return;
  if (c.state !== 'running' && !document.hidden) void c.resume().catch(() => undefined);
  const d = sfxBus;
  const t = c.currentTime + 0.01;
  switch (name) {
    case 'rotate': // xoay ô mạch: "tách" nhỏ đi lên
      voice(900, t, 0.05, 0.045, d, { type: 'triangle', glideTo: 1180 });
      jingle(t, 0.012, d, 0.03);
      break;
    case 'connect':
      bell(N(E5), t, 0.35, 0.06, d);
      break;
    case 'toggle': // bật/tắt đèn: chuông nhỏ + nền nhẹ
      bell(N(G5), t, 0.2, 0.05, d);
      voice(N(G4), t, 0.09, 0.025, d);
      break;
    case 'fill': // tô ô: "pop" gỗ mềm
      voice(N(C5), t, 0.07, 0.05, d, { glideTo: N(C5) * 0.94 });
      jingle(t, 0.01, d, 0.025);
      break;
    case 'mark': // đánh dấu X: tiếng trầm hơn, ngắn
      voice(330, t, 0.06, 0.04, d, { type: 'triangle', glideTo: 262 });
      break;
    case 'select':
      bell(N(C6), t, 0.12, 0.035, d);
      break;
    case 'error': { // sai: hai nốt đi xuống, mềm, qua lọc thông thấp
      const lp = lowpass(1200, d, 0.5);
      if (!lp) break;
      voice(N(E4), t, 0.16, 0.05, lp, { type: 'triangle' });
      voice(N(C4), t + 0.1, 0.2, 0.05, lp, { type: 'triangle' });
      break;
    }
    case 'solve':
      [G5, B5, D6].forEach((m, i) => bell(N(m), t + i * 0.07, 0.5, 0.055, d));
      sleighShake(t + 0.05, 0.3, 0.02, d);
      break;
    case 'level':
      [C5, E5, G5, C6, E6].forEach((m, i) => bell(N(m), t + i * 0.085, 0.8, 0.06, d));
      [C5, E5, G5].forEach((m) => bell(N(m), t + 0.5, 1.2, 0.035, d));
      voice(N(C4 - 12), t + 0.5, 0.6, 0.06, d);
      sleighShake(t, 0.9, 0.03, d);
      break;
    case 'points':
      bell(N(B5), t, 0.25, 0.04, d);
      bell(N(E6), t + 0.06, 0.3, 0.04, d);
      break;
    case 'milestone':
      [G4, C5, E5, G5].forEach((m, i) => bell(N(m), t + i * 0.11, 0.8, 0.06, d));
      bell(N(C6), t + 0.5, 1.0, 0.05, d);
      sleighShake(t + 0.4, 0.6, 0.025, d);
      break;
    case 'extraRun': // thêm lượt: vút lên + 3 chuông
      noiseSweep(t, 0.35, 800, 6000, 0.025, d);
      [G5, C6, E6].forEach((m, i) => bell(N(m), t + 0.2 + i * 0.08, 0.6, 0.05, d));
      sleighShake(t + 0.25, 0.4, 0.02, d);
      break;
    case 'open': { // mở rương: dồn dập ~1.2s
      const lp = lowpass(500, d, 1.4);
      if (lp) {
        lp.frequency.setValueAtTime(400, t);
        lp.frequency.exponentialRampToValueAtTime(2400, t + 1.2);
        voice(98, t, 1.2, 0.045, lp, { type: 'triangle', glideTo: 196, attack: 0.6, shape: 'sustain', release: 0.08 });
      }
      noiseSweep(t, 1.2, 400, 5000, 0.018, d);
      for (let i = 0; i < 14; i++) {
        const ti = t + 1.15 * (1 - Math.pow(1 - i / 14, 1.6));
        jingle(ti, 0.01 + 0.025 * (i / 13), d, 0.08);
      }
      bell(N(C6), t + 1.18, 0.3, 0.03, d);
      break;
    }
    case 'common':
      [C5, G5, C6].forEach((m, i) => bell(N(m), t + i * 0.1, 0.8, 0.06, d));
      break;
    case 'rare':
      [C5, E5, G5, B5, D6].forEach((m, i) => bell(N(m), t + i * 0.08, 0.9, 0.06, d));
      sleighShake(t + 0.1, 0.5, 0.02, d);
      break;
    case 'epic': {
      const lp = lowpass(1400, d, 1.9);
      if (lp) [C4, E4, G4].forEach((m) => voice(N(m), t, 1.0, 0.03, lp, { type: 'triangle', attack: 0.25, shape: 'sustain', release: 0.5 }));
      [C5, E5, G5, C6, E6, G6].forEach((m, i) => bell(N(m), t + i * 0.075, 1.0, 0.06, d));
      sleighShake(t + 0.1, 0.8, 0.03, d);
      break;
    }
    case 'legendary': {
      voice(65, t, 0.9, 0.09, d, { glideTo: 55 }); // "bùm" trầm mềm
      const lp = lowpass(1600, d, 3);
      if (lp) [C4, E4, G4, C5].forEach((m) => voice(N(m), t, 1.8, 0.028, lp, { type: 'triangle', attack: 0.35, shape: 'sustain', release: 0.7 }));
      [G4, C5, E5, G5, C6, E6, G6, C7].forEach((m, i) => bell(N(m), t + i * 0.08, 1.3, 0.065, d));
      // Mưa lấp lánh đi xuống (ngũ cung)
      [C7, A5 + 12, G6, E6, D6, C6, A5, G5, E5, D5].forEach((m, i) => glock(N(m), t + 0.75 + i * 0.045, 0.5, 0.025, d));
      sleighShake(t + 0.1, 1.8, 0.04, d);
      [C6, E6, G6].forEach((m) => bell(N(m), t + 1.2, 1.8, 0.035, d));
      break;
    }
  }
}

// ───────────────────────────── Nhạc nền ─────────────────────────────

const LOOKAHEAD_SEC = 0.25;
const TICK_MS = 50;

interface Player {
  out: GainNode;
  padLp: BiquadFilterNode;
  state: SchedulerState;
}

let player: Player | null = null;
const songCache = new Map<number, RenderedSong>();

function provideSong(_songIndex: number, cycle: number): RenderedSong {
  let s = songCache.get(cycle);
  if (!s) {
    s = renderJingleBells(cycle);
    if (songCache.size > 3) songCache.clear();
    songCache.set(cycle, s);
  }
  return s;
}

function playNote({ ev, time, spb, gain }: DueEvent, p: Player): void {
  const f = midiToFreq(ev.midi);
  const len = ev.dur * spb;
  const level = ev.vel * gain;
  switch (ev.inst) {
    case 'lead': { // celesta mềm: sine + bội âm nhỏ, tắt dần
      const d = Math.min(len + 0.27, 1.95);
      voice(f, time, d, 0.16 * level, p.out, { attack: 0.008 });
      voice(f * 2, time, d * 0.4, 0.03 * level, p.out, { attack: 0.006 });
      voice(f * 4, time, d * 0.15, 0.008 * level, p.out, { attack: 0.004 });
      break;
    }
    case 'pad':
      voice(f, time, len, 0.02 * level, p.padLp, { type: 'triangle', attack: 0.25, shape: 'sustain', release: 0.45, detune: -4 });
      voice(f, time, len, 0.02 * level, p.padLp, { type: 'triangle', attack: 0.3, shape: 'sustain', release: 0.45, detune: 5 });
      break;
    case 'pluck':
      voice(f, time, 0.28, 0.035 * level, p.out, { type: 'triangle', attack: 0.004 });
      break;
    case 'bass':
      voice(f, time, Math.max(0.24, len * 0.82), 0.11 * level, p.out, { attack: 0.027 });
      voice(f * 2, time, Math.max(0.16, len * 0.46), 0.021 * level, p.out, { type: 'triangle', attack: 0.025 });
      break;
    case 'glock':
      glock(f, time, Math.min(1.4, len + 0.6), 0.04 * level, p.out);
      break;
    case 'sleigh':
      jingle(time, 0.022 * level, p.out, 0.1);
      break;
    case 'strings':
      voice(f, time, len, 0.046 * level, p.out, { type: 'triangle', attack: 0.023, shape: 'sustain', release: 0.05 });
      voice(f * 2, time, len * 0.64, 0.009 * level, p.out, { detune: 4, attack: 0.018 });
      break;
    case 'horn':
      voice(f, time, len, 0.046 * level, p.out, { type: 'triangle', attack: 0.065, shape: 'sustain', release: 0.24 });
      voice(f, time, len, 0.019 * level, p.out, { type: 'sawtooth', detune: -4, attack: 0.11, shape: 'sustain', release: 0.26 });
      voice(f * 2, time, len * 0.8, 0.011 * level, p.out, { attack: 0.09, shape: 'sustain', release: 0.18 });
      break;
    case 'drum':
      if (ev.midi === 36) {
        voice(116, time, 0.19, 0.23 * level, p.out, { glideTo: 47 });
        voice(930, time, 0.025, 0.026 * level, p.out, { type: 'triangle', glideTo: 480 });
      } else {
        voice(f * 1.32, time, 0.19, 0.135 * level, p.out, { glideTo: f * 0.77 });
        voice(f * 2.1, time, 0.075, 0.022 * level, p.out, { type: 'triangle', glideTo: f * 1.2 });
      }
      break;
    case 'snare':
      snare(time, level, p.out);
      break;
  }
}

function tick(): void {
  const p = player;
  if (!ctx || !p || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  const { due, state } = collectDue(p.state, now + LOOKAHEAD_SEC, provideSong, 1);
  p.state = state;
  for (const d of due) {
    // Timer bị trễ (tab bận) → bỏ qua nốt đã quá giờ thay vì phát dồn một lúc
    if (d.time < now - 0.05) continue;
    playNote(d, p);
  }
}

function startMusic(c: AudioContext): void {
  if (player || !master || c.state !== 'running') return;
  const now = c.currentTime;
  const out = c.createGain();
  const tone = c.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 4600;
  tone.Q.value = 0.4;
  const padLp = c.createBiquadFilter();
  padLp.type = 'lowpass';
  padLp.frequency.value = 900;
  padLp.Q.value = 0.5;
  padLp.connect(out);
  out.connect(tone);
  tone.connect(master);
  out.gain.setValueAtTime(0.0001, now);
  out.gain.linearRampToValueAtTime(musicTargetGain(getPrefsSnapshot(), focused), now + MUSIC_FADE_IN_SEC);
  const state: SchedulerState = { songIndex: 0, cycle: 0, songStart: now + 0.1, nextEvent: 0 };
  player = { out, padLp, state };
  setInterval(tick, TICK_MS);
  tick();
  musicListeners.forEach((listener) => listener());
}

/**
 * Chế độ tập trung: khi bàn giải đố đang mở, nhạc nền giảm còn 55% âm lượng đã đặt.
 * Gọi `setMusicFocus(true)` khi vào màn chơi và `setMusicFocus(false)` khi rời.
 */
export function setMusicFocus(isFocused: boolean): void {
  if (focused === isFocused) return;
  focused = isFocused;
  if (player) glideTo(player.out.gain, musicTargetGain(getPrefsSnapshot(), focused), 0.35);
}

/** Gọi trực tiếp trong sự kiện chạm/bấm để Safari cấp quyền phát. */
export function startBackgroundMusic(fromGesture = false): void {
  if (typeof document === 'undefined' || document.hidden) return;
  if (fromGesture) {
    // Safari có thể để Web Audio ở kênh bị tắt bởi chế độ im lặng mặc định.
    const { audioSession } = navigator as Navigator & { audioSession?: { type: string } };
    if (audioSession?.type === 'auto') audioSession.type = 'playback';
  }
  const c = ensureCtx();
  if (!c || c.state === 'closed') return;
  if (c.state === 'running') startMusic(c);
  else if (fromGesture || player || navigator.userActivation?.hasBeenActive) {
    void c.resume().then(() => { if (!document.hidden) startMusic(c); }, () => undefined);
  }
}

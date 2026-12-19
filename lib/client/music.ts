/**
 * NHẠC NỀN GIÁNG SINH — dữ liệu bài + logic thuần (không đụng Web Audio, test được trong Node).
 *
 * ── NGUỒN GIAI ĐIỆU & TÌNH TRẠNG BẢN QUYỀN ─────────────────────────────────────────────
 * Toàn bộ âm thanh được TỔNG HỢP bằng code (Web Audio API) lúc chạy. Không có file ghi âm,
 * không có bản phối hiện đại nào được chép lại. Chỉ dùng giai điệu thuộc phạm vi công cộng
 * (public domain) hoặc giai điệu do dự án tự sáng tác; phần phối (hợp âm, bass, bộ gõ,
 * arpeggio) là do code sinh ra từ các quy tắc đơn giản bên dưới.
 *
 *  1. "Jingle Bells" (ban đầu "One Horse Open Sleigh") — James Lord Pierpont, xuất bản 1857.
 *     Tác giả mất 1893 → giai điệu thuộc public domain trên toàn thế giới.
 *  2. "Deck the Halls" — giai điệu dân gian xứ Wales "Nos Galan" (thế kỷ 16–18), khuyết danh,
 *     public domain.
 *  3. "We Wish You a Merry Christmas" — bài hát dân gian truyền thống miền Tây nước Anh
 *     (West Country), khuyết danh, public domain.
 *  4. "Đêm tuyết ở trạm dữ liệu" — giai điệu GỐC do dự án tự sáng tác bằng code (không dựa
 *     trên bài nào), dự án sở hữu.
 *
 * Giai điệu được ghi lại ở dạng đơn giản (nốt + trường độ) từ dạng dân gian phổ biến, có thể
 * khác chút ít so với bản in cụ thể nào đó — đây là chủ đích, không sao chép bản phối nào.
 * ───────────────────────────────────────────────────────────────────────────────────────
 */

export type Instrument = 'lead' | 'pad' | 'pluck' | 'bass' | 'glock' | 'sleigh' | 'strings' | 'horn' | 'drum' | 'snare';
export type PassStyle = 'lead' | 'interlude';

export interface Section {
  /** Giai điệu: token "Nốt:phách" cách nhau bởi khoảng trắng, "|" là vạch nhịp (tùy chọn). Nghỉ: "R:1". */
  melody: string;
  /** Hợp âm theo ô nhịp, ngăn bởi "|"; trong một ô có thể có nhiều hợp âm (chia đều ô nhịp). */
  chords: string;
}

export interface Song {
  id: string;
  title: string;
  source: string;
  bpm: number;
  beatsPerBar: 3 | 4;
  /** Hệ số âm lượng riêng của bản phối, mặc định là 1. */
  gain?: number;
  /** Dịch giọng (nửa cung) để giai điệu chính nằm ở âm vực trung/thấp */
  transpose: number;
  perc: 'sleigh' | 'shaker' | 'march';
  sections: Record<string, Section>;
  form: Array<{ section: string; style: PassStyle }>;
}

export interface NoteEvent {
  beat: number;
  dur: number; // phách
  midi: number;
  inst: Instrument;
  vel: number; // 0..1
}

export interface RenderedSong {
  id: string;
  bpm: number;
  gain?: number;
  totalBeats: number;
  events: NoteEvent[];
}

// ───────────────────────────── Bài hát ─────────────────────────────

const JINGLE_BELLS: Song = {
  id: 'jingle-bells',
  title: 'Jingle Bells',
  source: 'J. L. Pierpont, 1857 — public domain',
  bpm: 132,
  beatsPerBar: 4,
  gain: 2,
  transpose: -2, // Sol trưởng → Fa trưởng
  perc: 'march',
  sections: {
    verse: {
      melody:
        'D4:1 B4:1 A4:1 G4:1 | D4:3 D4:.5 D4:.5 | D4:1 B4:1 A4:1 G4:1 | E4:4 | ' +
        'E4:1 C5:1 B4:1 A4:1 | F#4:4 | D5:1 D5:1 C5:1 A4:1 | B4:4 | ' +
        'D4:1 B4:1 A4:1 G4:1 | D4:4 | D4:1 B4:1 A4:1 G4:1 | E4:3 E4:1 | ' +
        'E4:1 C5:1 B4:1 A4:1 | D5:1 D5:1 D5:1 D5:1 | E5:1 D5:1 C5:1 A4:1 | G4:4',
      chords: 'G | G | G | C | C | D | D7 | G | G | G | G | C | Am | D | D7 | G',
    },
    chorus: {
      melody:
        'B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 | ' +
        'C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | B4:1 A4:1 A4:1 B4:1 | A4:2 D5:2 | ' +
        'B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 | ' +
        'C5:1 C5:1 C5:1 C5:1 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | D5:1 D5:1 C5:1 A4:1 | G4:4',
      chords: 'G | G | G | G | C | G | A7 | D7 | G | G | G | G | C | G | D7 | G',
    },
  },
  form: [
    { section: 'chorus', style: 'lead' },
    { section: 'verse', style: 'lead' },
    { section: 'chorus', style: 'lead' },
    { section: 'verse', style: 'interlude' },
    { section: 'chorus', style: 'lead' },
  ],
};

const DECK_THE_HALLS: Song = {
  id: 'deck-the-halls',
  title: 'Deck the Halls',
  source: 'Giai điệu dân gian xứ Wales "Nos Galan" — public domain',
  bpm: 104,
  beatsPerBar: 4,
  transpose: -2, // Sol trưởng → Fa trưởng
  perc: 'shaker',
  sections: {
    a: {
      melody:
        'D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | A4:.5 B4:.5 C5:.5 A4:.5 B4:1.5 A4:.5 | G4:1 F#4:1 G4:2 | ' +
        'D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | A4:.5 B4:.5 C5:.5 A4:.5 B4:1.5 A4:.5 | G4:1 F#4:1 G4:2',
      chords: 'G | G D | Am G | D7 G | G | G D | Am G | D7 G',
    },
    b: {
      melody:
        'A4:1.5 B4:.5 C5:1 A4:1 | B4:1.5 C5:.5 D5:1 A4:1 | B4:.5 C#5:.5 D5:1 E5:.5 F#5:.5 G5:1 | F#5:1 E5:1 D5:2 | ' +
        'D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | E4:.5 E4:.5 E4:.5 E4:.5 D4:1.5 C5:.5 | B4:1 A4:1 G4:2',
      chords: 'D7 | G D | A7 D | A7 D | G | G D | C G | D7 G',
    },
  },
  form: [
    { section: 'a', style: 'lead' },
    { section: 'b', style: 'lead' },
    { section: 'a', style: 'interlude' },
    { section: 'b', style: 'interlude' },
    { section: 'a', style: 'lead' },
    { section: 'b', style: 'lead' },
  ],
};

const WE_WISH: Song = {
  id: 'we-wish-you',
  title: 'We Wish You a Merry Christmas',
  source: 'Dân gian truyền thống miền Tây nước Anh — public domain',
  bpm: 108,
  beatsPerBar: 3,
  transpose: 0, // Sol trưởng
  perc: 'shaker',
  sections: {
    // Nốt nhắc (pickup) "We" được đặt ở phách cuối ô nhịp cuối để vòng lặp liền mạch
    a: {
      melody:
        'G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 | E4:1 E4:1 E4:1 | A4:1 A4:.5 B4:.5 A4:.5 G4:.5 | F#4:1 D4:1 D4:1 | ' +
        'B4:1 B4:.5 C5:.5 B4:.5 A4:.5 | G4:1 E4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:2 D4:1',
      chords: 'G | C | A7 | D | B7 | Em | C D7 | G',
    },
    b: {
      melody:
        'G4:1 G4:1 G4:1 | F#4:2 F#4:1 | G4:1 F#4:1 E4:1 | D4:2 A4:1 | ' +
        'B4:1 A4:1 G4:1 | D5:1 D4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:2 D4:1',
      chords: 'G | D | Em | D | G | Bm | C D7 | G',
    },
  },
  form: [
    { section: 'a', style: 'lead' },
    { section: 'a', style: 'lead' },
    { section: 'b', style: 'lead' },
    { section: 'a', style: 'interlude' },
    { section: 'b', style: 'interlude' },
    { section: 'a', style: 'lead' },
  ],
};

const ORIGINAL_SNOW: Song = {
  id: 'dem-tuyet-tram-du-lieu',
  title: 'Đêm tuyết ở trạm dữ liệu (sáng tác gốc)',
  source: 'Sáng tác gốc của dự án — dự án sở hữu',
  bpm: 100,
  beatsPerBar: 4,
  transpose: 0, // Fa trưởng
  perc: 'sleigh',
  sections: {
    a: {
      melody:
        'C5:1.5 A4:.5 F4:1 A4:1 | G4:2 E4:1 G4:1 | A4:1.5 F4:.5 D4:1 F4:1 | D4:3 R:1 | ' +
        'C5:1 A4:1 C5:1 D5:1 | C5:2 G4:2 | Bb4:1 A4:1 G4:1 E4:1 | F4:3 R:1',
      chords: 'F | C | Dm | Bb | F | C | Bb C | F',
    },
    b: {
      melody:
        'D5:1.5 C5:.5 Bb4:1 F4:1 | A4:2 C5:2 | Bb4:1.5 A4:.5 G4:1 D4:1 | G4:3 R:1 | ' +
        'F4:1 A4:1 D5:1.5 C5:.5 | Bb4:2 F4:2 | G4:1 Bb4:1 E4:1 G4:1 | F4:4',
      chords: 'Bb | F | Gm | C | Dm | Bb | Gm C | F',
    },
  },
  form: [
    { section: 'a', style: 'lead' },
    { section: 'b', style: 'lead' },
    { section: 'a', style: 'interlude' },
    { section: 'b', style: 'interlude' },
    { section: 'a', style: 'lead' },
  ],
};

/** Danh sách phát xoay vòng. Mỗi vòng playlist dịch giọng nhẹ theo CYCLE_TRANSPOSE để đỡ đơn điệu. */
export const PLAYLIST: readonly Song[] = [JINGLE_BELLS, ORIGINAL_SNOW, DECK_THE_HALLS, WE_WISH];
export const CYCLE_TRANSPOSE: readonly number[] = [0, -2, 1];

// ───────────────────────────── Phân tích nốt / hợp âm ─────────────────────────────

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteToMidi(name: string): number {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`Nốt không hợp lệ: ${name}`);
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return 12 * (Number(m[3]) + 1) + (PC[m[1]!] ?? 0) + acc;
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export interface MelodyNote {
  midi: number | null; // null = nghỉ
  beats: number;
}

export function parseMelody(src: string): MelodyNote[] {
  return src
    .split(/\s+/)
    .filter((t) => t && t !== '|')
    .map((tok) => {
      const [name, dur] = tok.split(':');
      const beats = Number(dur);
      if (!name || !Number.isFinite(beats) || beats <= 0) throw new Error(`Token giai điệu không hợp lệ: ${tok}`);
      return { midi: name === 'R' ? null : noteToMidi(name), beats };
    });
}

export interface Chord {
  root: number; // pitch class 0..11
  intervals: number[];
}

export function parseChord(sym: string): Chord {
  const m = /^([A-G])(#|b)?(m7|maj7|m|7)?$/.exec(sym);
  if (!m) throw new Error(`Hợp âm không hợp lệ: ${sym}`);
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const root = ((PC[m[1]!] ?? 0) + acc + 12) % 12;
  const q = m[3] ?? '';
  const intervals =
    q === 'm' ? [0, 3, 7] : q === '7' ? [0, 4, 7, 10] : q === 'm7' ? [0, 3, 7, 10] : q === 'maj7' ? [0, 4, 7, 11] : [0, 4, 7];
  return { root, intervals };
}

/** Mỗi ô nhịp → danh sách hợp âm (chia đều ô nhịp) */
export function parseChordBars(src: string): Chord[][] {
  return src.split('|').map((bar) =>
    bar
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map(parseChord),
  );
}

export function melodyBeats(notes: MelodyNote[]): number {
  return notes.reduce((s, n) => s + n.beats, 0);
}

// ───────────────────────────── PRNG có seed (humanize tái lập được) ─────────────────────────────

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────────────────────────── Phối khí (sinh sự kiện nốt) ─────────────────────────────

/** Âm vực: giai điệu chính giới hạn trung/thấp để không gây xao nhãng khi giải đố */
export const LEAD_MIN_MIDI = 55; // G3
export const LEAD_MAX_MIDI = 79; // G5

function chordVoicing(c: Chord, transpose: number): number[] {
  const rootPc = (((c.root + transpose) % 12) + 12) % 12;
  const base = 48 + rootPc; // C3..B3
  return c.intervals.map((iv) => base + iv);
}

function bassNote(c: Chord, transpose: number, interval = 0): number {
  const rootPc = (((c.root + transpose) % 12) + 12) % 12;
  return 36 + ((rootPc + interval) % 12); // C2..B2
}

const MARCH_STRINGS = [0, 2, 1, 2] as const;

/**
 * Sinh danh sách sự kiện nốt cho cả bài (theo `form`). Thuần, tái lập được theo `seed`.
 * - style 'lead': chuông celesta hát giai điệu + pad ấm + bass + bộ gõ rất nhẹ + vài tiếng glock lấp lánh.
 * - style 'interlude': không có giai điệu chính (nghỉ tai khi giải đố) — pizzicato hợp âm + arpeggio glock thưa.
 * - perc 'march': trống hành khúc, dây chơi móc đơn và kèn nhấn các câu điệp khúc.
 */
export function renderSong(song: Song, opts: { transpose?: number; seed?: number } = {}): RenderedSong {
  const tr = song.transpose + (opts.transpose ?? 0);
  const rand = mulberry32(opts.seed ?? 1);
  const human = (v: number) => Math.min(1, v * (0.9 + 0.2 * rand()));
  const bpb = song.beatsPerBar;
  const march = song.perc === 'march';
  const events: NoteEvent[] = [];
  let offset = 0;

  for (const part of song.form) {
    const sec = song.sections[part.section];
    if (!sec) throw new Error(`Thiếu đoạn ${part.section} trong ${song.id}`);
    const notes = parseMelody(sec.melody);
    const bars = parseChordBars(sec.chords);
    const lead = part.style === 'lead';
    const chorus = march && lead && part.section === 'chorus';

    if (lead) {
      let b = 0;
      for (const n of notes) {
        if (n.midi !== null) {
          events.push({ beat: offset + b, dur: n.beats, midi: n.midi + tr, inst: 'lead', vel: human(n.beats >= 2 ? 0.8 : 0.72) });
        }
        b += n.beats;
      }
    }

    bars.forEach((chords, barIdx) => {
      const barStart = offset + barIdx * bpb;
      const seg = bpb / chords.length;
      const fill = march && lead && barIdx % 8 === 7;
      const lastBar = barIdx === bars.length - 1;
      chords.forEach((c, ci) => {
        const segStart = barStart + ci * seg;
        const voicing = chordVoicing(c, tr);
        // Pad ấm (nhỏ hơn ở đoạn interlude)
        for (const m of voicing.slice(0, 3)) {
          events.push({ beat: segStart, dur: seg, midi: m, inst: 'pad', vel: lead && !march ? 0.55 : 0.4 });
        }
        // Bass: nốt gốc đầu đoạn; ô nhịp 4/4 trọn hợp âm thêm nốt quãng 5 ở phách 3
        events.push({ beat: segStart, dur: Math.min(seg, 2) * 0.8, midi: bassNote(c, tr), inst: 'bass', vel: human(0.7) });
        if (seg === 4) {
          events.push({ beat: segStart + 2, dur: 1.6, midi: bassNote(c, tr, 7), inst: 'bass', vel: human(0.55) });
        }
        if (march && lead) {
          for (let pulse = 0; pulse < seg * 2; pulse++) {
            const beatInBar = ci * seg + pulse / 2;
            if (fill && beatInBar >= 3) break;
            const tone = MARCH_STRINGS[pulse % MARCH_STRINGS.length]!;
            events.push({ beat: segStart + pulse / 2, dur: 0.24, midi: voicing[tone]! + 12, inst: 'strings', vel: human(pulse % 2 ? 0.3 : 0.49) });
          }
        }
        if (chorus && (barIdx % 4 === 0 || lastBar)) {
          for (const midi of [voicing[0]!, voicing[2]!]) {
            events.push({ beat: segStart, dur: Math.min(seg, lastBar ? 2 : 1.35), midi, inst: 'horn', vel: human(0.64) });
          }
        }
        if (!lead) {
          // Pizzicato hợp âm trên phách yếu
          for (let k = 0; k < seg; k++) {
            const beatInBar = ci * seg + k;
            const weak = bpb === 4 ? beatInBar === 1 || beatInBar === 3 : beatInBar >= 1;
            if (!weak) continue;
            for (const m of voicing.slice(0, 3)) {
              events.push({ beat: segStart + k, dur: 0.5, midi: m + 12, inst: 'pluck', vel: human(0.5) });
            }
          }
        }
      });

      // Glock: interlude = arpeggio thưa; lead = 1 tiếng lấp lánh mỗi 4 ô nhịp
      const first = chords[0];
      if (!first) return;
      const tones = chordVoicing(first, tr);
      if (!lead) {
        const step = bpb === 4 ? 2 : 3;
        for (let k = 0; k < bpb; k += step) {
          const m = tones[(barIdx + k / step) % tones.length]!;
          events.push({ beat: barStart + k, dur: 1.5, midi: m + 24, inst: 'glock', vel: human(0.45) });
        }
      } else if (barIdx % 4 === 3 && !fill) {
        const m = tones[(barIdx >> 2) % tones.length]!;
        events.push({ beat: barStart + bpb - 0.5, dur: 1, midi: m + 24, inst: 'glock', vel: human(0.35) });
      }

      // Nhịp chính cố định, nhường phách cuối cho tom ở chỗ chốt câu.
      if (march) {
        for (const beat of [0, 2]) {
          events.push({ beat: barStart + beat, dur: 0.5, midi: 36, inst: 'drum', vel: lead ? (beat === 0 ? 0.88 : 0.68) : 0.53 });
        }
        for (const beat of fill ? [1] : lead ? [1, 3] : [3]) {
          events.push({ beat: barStart + beat, dur: 0.3, midi: 0, inst: 'snare', vel: lead ? 0.69 : 0.39 });
        }
        const sleighBeats = chorus ? [0.5, 1.5, 2.5, 3.5] : lead ? [0.5, 2.5] : [1.5];
        for (const beat of sleighBeats) {
          if (fill && beat >= 3) break;
          events.push({ beat: barStart + beat, dur: 0.2, midi: 0, inst: 'sleigh', vel: human(chorus ? 0.46 : 0.37) });
        }
        if (fill) {
          for (const [beat, midi] of [[3, 45], [3.5, 41]] as const) {
            events.push({ beat: barStart + beat, dur: 0.25, midi, inst: 'drum', vel: 0.69 });
          }
        }
        return;
      }

      // Bộ gõ nhẹ cho các bản phối còn lại.
      for (let k = 0; k < bpb; k++) {
        const isBack = bpb === 4 ? k === 1 || k === 3 : k >= 1;
        if (isBack && (lead || k === bpb - 1)) {
          events.push({ beat: barStart + k, dur: 0.25, midi: 0, inst: 'sleigh', vel: human(song.perc === 'sleigh' ? 0.7 : 0.45) });
        }
        if (lead && song.perc === 'sleigh') {
          events.push({ beat: barStart + k + 0.5, dur: 0.2, midi: 0, inst: 'sleigh', vel: human(0.35) });
        }
      }
    });

    offset += melodyBeats(notes);
  }

  events.sort((a, b) => a.beat - b.beat);
  return { id: song.id, bpm: song.bpm, gain: song.gain, totalBeats: offset, events };
}

// ───────────────────────────── Bộ lập lịch (lookahead) — phần toán thuần ─────────────────────────────

export function secondsPerBeat(bpm: number): number {
  return 60 / bpm;
}

export function beatToTime(songStart: number, beat: number, bpm: number): number {
  return songStart + beat * secondsPerBeat(bpm);
}

export interface SchedulerState {
  songIndex: number;
  cycle: number;
  songStart: number; // giây theo AudioContext.currentTime
  nextEvent: number;
}

export interface DueEvent {
  ev: NoteEvent;
  time: number;
  spb: number;
  gain: number;
}

export type SongProvider = (songIndex: number, cycle: number) => RenderedSong;

/**
 * Lấy mọi sự kiện có thời điểm < horizon (currentTime + lookahead) kể từ con trỏ hiện tại.
 * Bài kế tiếp bắt đầu ĐÚNG lúc bài trước kết thúc → vòng lặp liền mạch, không trôi nhịp
 * (thời gian tính từ songStart, không cộng dồn sai số của timer).
 */
export function collectDue(
  state: SchedulerState,
  horizon: number,
  provider: SongProvider,
  playlistLength: number,
): { due: DueEvent[]; state: SchedulerState } {
  const due: DueEvent[] = [];
  let { songIndex, cycle, songStart, nextEvent } = state;
  let song = provider(songIndex, cycle);
  for (let guard = 0; guard < 100_000; guard++) {
    const spb = secondsPerBeat(song.bpm);
    const ev = song.events[nextEvent];
    if (ev) {
      const t = songStart + ev.beat * spb;
      if (t >= horizon) break;
      due.push({ ev, time: t, spb, gain: song.gain ?? 1 });
      nextEvent++;
      continue;
    }
    const songEnd = songStart + song.totalBeats * spb;
    if (songEnd >= horizon || song.totalBeats <= 0) break;
    songIndex++;
    if (songIndex >= playlistLength) {
      songIndex = 0;
      cycle++;
    }
    songStart = songEnd;
    nextEvent = 0;
    song = provider(songIndex, cycle);
  }
  return { due, state: { songIndex, cycle, songStart, nextEvent } };
}

/** Bài trong playlist theo vòng, có dịch giọng theo vòng và seed khác nhau (tái lập được) */
export function renderPlaylistEntry(songIndex: number, cycle: number): RenderedSong {
  const song = PLAYLIST[songIndex % PLAYLIST.length]!;
  const t = CYCLE_TRANSPOSE[cycle % CYCLE_TRANSPOSE.length] ?? 0;
  return renderSong(song, { transpose: t, seed: 1000 + songIndex * 97 + cycle * 7919 });
}

/** Nhạc nền của người chơi lặp Jingle Bells cùng giọng để nối vòng liền nhịp. */
export function renderJingleBells(cycle: number): RenderedSong {
  return renderSong(JINGLE_BELLS, { seed: 1000 + cycle * 7919 });
}

import { describe, expect, it } from 'vitest';
import {
  CYCLE_TRANSPOSE,
  LEAD_MAX_MIDI,
  LEAD_MIN_MIDI,
  PLAYLIST,
  beatToTime,
  collectDue,
  melodyBeats,
  midiToFreq,
  mulberry32,
  noteToMidi,
  parseChord,
  parseChordBars,
  parseMelody,
  renderPlaylistEntry,
  renderSong,
  secondsPerBeat,
  type RenderedSong,
} from '@/lib/client/music';
import {
  DEFAULT_PREFS,
  FOCUS_DUCK,
  clampVolume,
  musicTargetGain,
  normalizePrefs,
  shouldThrottle,
  volumeToGain,
} from '@/lib/client/sound';

describe('ký hiệu nốt / hợp âm', () => {
  it('đổi tên nốt sang MIDI và tần số', () => {
    expect(noteToMidi('C4')).toBe(60);
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('F#4')).toBe(66);
    expect(noteToMidi('Bb4')).toBe(70);
    expect(midiToFreq(69)).toBeCloseTo(440);
    expect(midiToFreq(81)).toBeCloseTo(880);
    expect(() => noteToMidi('H4')).toThrow();
  });

  it('phân tích hợp âm', () => {
    expect(parseChord('G')).toEqual({ root: 7, intervals: [0, 4, 7] });
    expect(parseChord('Am')).toEqual({ root: 9, intervals: [0, 3, 7] });
    expect(parseChord('D7')).toEqual({ root: 2, intervals: [0, 4, 7, 10] });
    expect(parseChord('Bb').root).toBe(10);
    expect(() => parseChord('Xsus')).toThrow();
  });

  it('phân tích giai điệu, bỏ qua vạch nhịp, hỗ trợ nghỉ', () => {
    const m = parseMelody('C4:1 R:.5 D4:.5 | E4:2');
    expect(m).toEqual([
      { midi: 60, beats: 1 },
      { midi: null, beats: 0.5 },
      { midi: 62, beats: 0.5 },
      { midi: 64, beats: 2 },
    ]);
    expect(melodyBeats(m)).toBe(4);
    expect(() => parseMelody('C4:0')).toThrow();
  });
});

describe('dữ liệu bài hát', () => {
  it('playlist có 2–4 bài, tempo 100–120 BPM', () => {
    expect(PLAYLIST.length).toBeGreaterThanOrEqual(2);
    expect(PLAYLIST.length).toBeLessThanOrEqual(4);
    for (const s of PLAYLIST) {
      expect(s.bpm).toBeGreaterThanOrEqual(100);
      expect(s.bpm).toBeLessThanOrEqual(120);
      expect(s.source.length).toBeGreaterThan(0);
    }
  });

  for (const song of PLAYLIST) {
    describe(song.title, () => {
      for (const [name, sec] of Object.entries(song.sections)) {
        it(`đoạn "${name}": tổng phách là số nguyên ô nhịp & khớp số ô hợp âm (vòng lặp liền mạch)`, () => {
          const notes = parseMelody(sec.melody);
          const total = melodyBeats(notes);
          const bars = parseChordBars(sec.chords);
          expect(total % song.beatsPerBar).toBe(0);
          expect(total / song.beatsPerBar).toBe(bars.length);
          bars.forEach((b) => expect(b.length).toBeGreaterThan(0));
        });

        it(`đoạn "${name}": mỗi ô nhịp có đúng ${song.beatsPerBar} phách (theo vạch "|")`, () => {
          const barsSrc = sec.melody.split('|');
          for (const bar of barsSrc) expect(melodyBeats(parseMelody(bar))).toBe(song.beatsPerBar);
        });
      }

      it('form chỉ tham chiếu đoạn có thật', () => {
        for (const f of song.form) expect(song.sections[f.section]).toBeDefined();
      });

      it('giai điệu chính ở âm vực trung/thấp với mọi mức dịch giọng theo vòng', () => {
        for (const t of CYCLE_TRANSPOSE) {
          const r = renderSong(song, { transpose: t });
          const leads = r.events.filter((e) => e.inst === 'lead');
          expect(leads.length).toBeGreaterThan(0);
          for (const e of leads) {
            expect(e.midi).toBeGreaterThanOrEqual(LEAD_MIN_MIDI);
            expect(e.midi).toBeLessThanOrEqual(LEAD_MAX_MIDI);
          }
        }
      });

      it('render: tổng phách là số nguyên ô nhịp, sự kiện hợp lệ và nằm trong bài', () => {
        const r = renderSong(song, { seed: 7 });
        expect(r.totalBeats % song.beatsPerBar).toBe(0);
        let prev = -1;
        for (const e of r.events) {
          expect(e.beat).toBeGreaterThanOrEqual(prev);
          prev = e.beat;
          expect(e.beat).toBeGreaterThanOrEqual(0);
          expect(e.beat).toBeLessThan(r.totalBeats);
          expect(e.dur).toBeGreaterThan(0);
          expect(e.vel).toBeGreaterThan(0);
          expect(e.vel).toBeLessThanOrEqual(1);
        }
      });
    });
  }

  it('render tái lập được theo seed', () => {
    const s = PLAYLIST[0]!;
    expect(renderSong(s, { seed: 42 })).toEqual(renderSong(s, { seed: 42 }));
    expect(renderSong(s, { seed: 42 })).not.toEqual(renderSong(s, { seed: 43 }));
  });

  it('đoạn interlude không có giai điệu chính (nghỉ tai khi giải đố)', () => {
    const song = PLAYLIST[0]!;
    const onlyInterlude = { ...song, form: [{ section: song.form[0]!.section, style: 'interlude' as const }] };
    const r = renderSong(onlyInterlude);
    expect(r.events.some((e) => e.inst === 'lead')).toBe(false);
    expect(r.events.some((e) => e.inst === 'glock')).toBe(true);
  });

  it('một vòng playlist đủ dài (≥ 6 phút) để 60 phút không quá lặp', () => {
    const seconds = PLAYLIST.reduce((s, _x, i) => {
      const r = renderPlaylistEntry(i, 0);
      return s + r.totalBeats * secondsPerBeat(r.bpm);
    }, 0);
    expect(seconds).toBeGreaterThan(6 * 60);
  });

  it('PRNG mulberry32 tất định, trong [0,1)', () => {
    const a = mulberry32(5);
    const b = mulberry32(5);
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

describe('bộ lập lịch lookahead', () => {
  const songA: RenderedSong = {
    id: 'a',
    bpm: 120,
    totalBeats: 4,
    events: [0, 1, 2, 3].map((beat) => ({ beat, dur: 1, midi: 60, inst: 'lead' as const, vel: 1 })),
  };
  const songB: RenderedSong = {
    id: 'b',
    bpm: 60,
    totalBeats: 2,
    events: [0, 1].map((beat) => ({ beat, dur: 1, midi: 62, inst: 'lead' as const, vel: 1 })),
  };
  const provider = (i: number) => (i % 2 === 0 ? songA : songB);

  it('toán thời gian', () => {
    expect(secondsPerBeat(120)).toBe(0.5);
    expect(beatToTime(10, 3, 120)).toBe(11.5);
  });

  it('chỉ lấy sự kiện trước horizon và giữ con trỏ', () => {
    const start = { songIndex: 0, cycle: 0, songStart: 1, nextEvent: 0 };
    const r1 = collectDue(start, 1.6, provider, 2);
    expect(r1.due.map((d) => d.time)).toEqual([1, 1.5]);
    expect(r1.state.nextEvent).toBe(2);
    const r2 = collectDue(r1.state, 1.6, provider, 2);
    expect(r2.due).toEqual([]);
  });

  it('bài kế tiếp bắt đầu đúng lúc bài trước kết thúc; hết playlist thì sang vòng mới', () => {
    let state = { songIndex: 0, cycle: 0, songStart: 0, nextEvent: 0 };
    const times: number[] = [];
    // Mô phỏng nhiều lần tick nhỏ như setInterval
    for (let now = 0; now < 9; now += 0.05) {
      const r = collectDue(state, now + 0.25, provider, 2);
      state = r.state;
      times.push(...r.due.map((d) => d.time));
    }
    // A: 0,0.5,1,1.5 (kết thúc 2s) → B: 2,3 (kết thúc 4s) → A vòng 2: 4,4.5,5,5.5 → B: 6,7 → A: 8,8.5,9 (<9.2)
    expect(times).toEqual([0, 0.5, 1, 1.5, 2, 3, 4, 4.5, 5, 5.5, 6, 7, 8, 8.5, 9]);
    expect(state.cycle).toBe(2);
    expect(state.songIndex).toBe(0);
  });

  it('không lặp vô hạn với bài rỗng', () => {
    const empty: RenderedSong = { id: 'e', bpm: 100, totalBeats: 0, events: [] };
    const r = collectDue({ songIndex: 0, cycle: 0, songStart: 0, nextEvent: 0 }, 100, () => empty, 1);
    expect(r.due).toEqual([]);
  });
});

describe('prefs âm thanh', () => {
  it('mặc định: nhạc TẮT, hiệu ứng BẬT, nhạc 35, hiệu ứng 70', () => {
    expect(normalizePrefs(null, null)).toEqual({ music: false, sfx: true, musicVolume: 35, sfxVolume: 70 });
    expect(DEFAULT_PREFS.musicVolume).toBe(35);
  });

  it('chuyển đổi dạng cũ dq_sound_v1 {music, sfx}', () => {
    expect(normalizePrefs(null, { music: true, sfx: false })).toEqual({ music: true, sfx: false, musicVolume: 35, sfxVolume: 70 });
  });

  it('ưu tiên v2 khi có', () => {
    expect(normalizePrefs({ music: false, sfx: true, musicVolume: 10, sfxVolume: 90 }, { music: true, sfx: false })).toEqual({
      music: false,
      sfx: true,
      musicVolume: 10,
      sfxVolume: 90,
    });
  });

  it('kẹp và làm sạch dữ liệu hỏng', () => {
    expect(normalizePrefs({ music: 'yes', sfx: 1, musicVolume: 250, sfxVolume: -3 })).toEqual({
      music: false,
      sfx: true,
      musicVolume: 100,
      sfxVolume: 0,
    });
    expect(normalizePrefs([1, 2])).toEqual({ ...DEFAULT_PREFS });
    expect(clampVolume(NaN, 35)).toBe(35);
    expect(clampVolume(33.6, 0)).toBe(34);
  });

  it('thang âm lượng và giảm khi tập trung', () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(100)).toBe(1);
    expect(volumeToGain(50)).toBeGreaterThan(0);
    expect(volumeToGain(50)).toBeLessThan(volumeToGain(60));
    const p = { ...DEFAULT_PREFS };
    expect(musicTargetGain(p, true)).toBeCloseTo(musicTargetGain(p, false) * FOCUS_DUCK);
  });

  it('chống lặp hiệu ứng quá nhanh (40ms)', () => {
    expect(shouldThrottle(undefined, 1000)).toBe(false);
    expect(shouldThrottle(1000, 1030)).toBe(true);
    expect(shouldThrottle(1000, 1040)).toBe(false);
  });
});

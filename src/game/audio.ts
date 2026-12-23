import { TrackTheme } from '../types';

export type BgmMode = 'none' | 'title' | 'results' | `race_${TrackTheme}`;

function mtof(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

type LeadVoice = 'brass' | 'guitar' | 'calliope' | 'funk' | 'flute' | 'marimba' | 'crystal';
type ChordVoice = 'piano' | 'epiano' | 'organ' | 'pad';
type BassVoice = 'slap' | 'synth' | 'bouncy';

interface SongStep {
  lead?: number;
  leadLen?: number;
  arp?: number;
  chord?: number[];
  chordLen?: number;
  bass?: number;
  bassLen?: number;
  kick?: number;
  snare?: number;
  hat?: 'c' | 'o';
  tom?: 'h' | 'm' | 'l';
  crash?: boolean;
  perc?: number;
}

interface SongConfig {
  bpm: number;
  leadVoice: LeadVoice;
  chordVoice: ChordVoice;
  bassVoice: BassVoice;
  steps: SongStep[];
}

function buildSteps(
  length: number,
  chords: [number, number[], number][],
  melody: [number, number, number][],
  arps: [number, number][],
  bassPattern: (bar: number, stepInBar: number) => [number, number] | null,
  drumPattern: (bar: number, stepInBar: number, step: SongStep) => void,
): SongStep[] {
  const steps: SongStep[] = Array.from({ length }, () => ({}));
  for (const [st, notes, len] of chords) {
    if (st < length) {
      steps[st].chord = notes;
      steps[st].chordLen = len;
    }
  }
  for (const [st, note, len] of melody) {
    if (st < length) {
      steps[st].lead = note;
      steps[st].leadLen = len;
    }
  }
  for (const [st, note] of arps) {
    if (st < length) {
      steps[st].arp = note;
    }
  }
  const bars = Math.floor(length / 16);
  for (let bar = 0; bar < bars; bar++) {
    for (let s = 0; s < 16; s++) {
      const idx = bar * 16 + s;
      const b = bassPattern(bar, s);
      if (b) {
        steps[idx].bass = b[0];
        steps[idx].bassLen = b[1];
      }
      drumPattern(bar, s, steps[idx]);
    }
  }
  return steps;
}

// Standard 90s General MIDI Drum groove helper with crash & 3-tom fills!
function gmArcadeDrums(bar: number, s: number, st: SongStep, fast = false): void {
  if (bar % 4 === 0 && s === 0) st.crash = true;
  if (bar % 4 === 3 && s >= 12) {
    // Classic 90s MIDI 3-tom fill!
    if (s === 12) st.snare = 0.85;
    if (s === 13) st.tom = 'h';
    if (s === 14) st.tom = 'm';
    if (s === 15) st.tom = 'l';
    return;
  }
  if (s % 4 === 0) st.kick = 0.95;
  if (fast && s === 10) st.kick = 0.82;
  if (s === 14 && bar % 2 === 1) st.kick = 0.78;
  if (s === 4 || s === 12) st.snare = 0.88;
  if (s === 7 || s === 9) st.snare = 0.24;
  st.hat = s % 4 === 2 ? 'o' : 'c';
}

// ---------------------------------------------------------------------------
// TITLE & RESULTS SONGS (90s Windows GS Wavetable MIDI Pop Style)
// ---------------------------------------------------------------------------
const TITLE_SONG: SongConfig = {
  bpm: 132,
  leadVoice: 'brass',
  chordVoice: 'piano',
  bassVoice: 'slap',
  steps: buildSteps(
    64,
    [
      [0, [60, 65, 69, 72], 6], [6, [60, 65, 69, 72], 6], [12, [60, 65, 69, 74], 4],
      [16, [62, 67, 71, 74], 6], [22, [62, 67, 71, 74], 6], [28, [62, 67, 71, 76], 4],
      [32, [59, 64, 67, 74], 6], [38, [60, 64, 69, 72], 6], [44, [60, 64, 69, 76], 4],
      [48, [57, 62, 65, 72], 8], [56, [60, 64, 67, 74], 8],
    ],
    [
      [0, 77, 3], [3, 79, 2], [6, 81, 5], [12, 79, 2], [14, 77, 2],
      [16, 76, 3], [19, 74, 2], [22, 79, 5], [28, 77, 2], [30, 76, 2],
      [32, 74, 3], [35, 76, 2], [38, 81, 4], [42, 84, 3], [46, 81, 2],
      [48, 79, 4], [52, 77, 3], [56, 76, 4], [60, 79, 3],
    ],
    [[2, 84], [10, 88], [18, 86], [26, 83], [34, 84], [44, 88], [50, 86], [58, 84]],
    (bar, s) => {
      const roots = [41, 43, 40, 38];
      const r = bar === 3 && s >= 8 ? 36 : roots[bar];
      if (s === 0 || s === 8) return [r, 3];
      if (s === 3) return [r, 2];
      if (s === 6 || s === 14) return [r + 12, 2];
      if (s === 11) return [r + 7, 2];
      return null;
    },
    (bar, s, st) => gmArcadeDrums(bar, s, st, false),
  ),
};

const RESULTS_SONG: SongConfig = {
  bpm: 138,
  leadVoice: 'brass',
  chordVoice: 'piano',
  bassVoice: 'slap',
  steps: buildSteps(
    64,
    [
      [0, [60, 64, 67, 72], 8], [8, [60, 65, 69, 72], 8],
      [16, [62, 65, 69, 74], 8], [24, [62, 67, 71, 74], 8],
      [32, [64, 67, 71, 76], 8], [40, [60, 64, 69, 72], 8],
      [48, [62, 65, 69, 72], 8], [56, [62, 67, 71, 74], 8],
    ],
    [
      [0, 72, 2], [2, 76, 2], [4, 79, 3], [8, 81, 4], [12, 77, 3],
      [16, 74, 2], [18, 77, 2], [20, 81, 3], [24, 83, 5], [30, 79, 2],
      [32, 84, 4], [36, 83, 3], [40, 81, 4], [44, 76, 3],
      [48, 77, 3], [51, 81, 3], [54, 79, 4], [60, 74, 3],
    ],
    [[6, 88], [14, 89], [22, 91], [38, 91], [46, 88], [58, 86]],
    (bar, s) => {
      const pairs: [number, number][] = [[36, 41], [38, 43], [40, 45], [38, 43]];
      const r = s < 8 ? pairs[bar][0] : pairs[bar][1];
      if (s % 4 === 0) return [r, 2];
      if (s % 4 === 2) return [r + 12, 2];
      return null;
    },
    (bar, s, st) => gmArcadeDrums(bar, s, st, false),
  ),
};

// ---------------------------------------------------------------------------
// 12 COURSE-SPECIFIC 90s GM/SOUNDCANVAS ORIGINAL SOUNDTRACKS
// ---------------------------------------------------------------------------

// R1: Forest Oval — Upbeat SC-55 Brass & Bright Piano Kart Anthem (148 BPM)
const FOREST_SONG: SongConfig = {
  bpm: 148,
  leadVoice: 'brass',
  chordVoice: 'piano',
  bassVoice: 'slap',
  steps: buildSteps(
    128,
    [
      [0, [60, 64, 67, 72], 4], [6, [60, 64, 67, 72], 4], [12, [60, 64, 67, 74], 4],
      [16, [59, 62, 67, 74], 4], [22, [59, 62, 67, 74], 4], [28, [59, 65, 67, 74], 4],
      [32, [60, 64, 69, 72], 4], [38, [60, 64, 69, 72], 4], [44, [60, 64, 69, 76], 4],
      [48, [60, 65, 69, 76], 6], [56, [62, 67, 71, 74], 6],
      [64, [60, 65, 69, 76], 6], [70, [60, 65, 69, 74], 6],
      [80, [59, 64, 67, 74], 6], [88, [60, 64, 69, 76], 6],
      [96, [62, 65, 69, 74], 6], [102, [62, 65, 69, 76], 6],
      [112, [60, 65, 67, 74], 6], [120, [59, 65, 67, 74], 6],
    ],
    [
      [0, 76, 3], [3, 79, 3], [6, 84, 5], [12, 83, 2], [14, 79, 2],
      [16, 81, 3], [19, 79, 3], [22, 74, 5], [28, 76, 2], [30, 79, 2],
      [32, 81, 4], [36, 84, 3], [40, 88, 5], [46, 86, 2],
      [48, 84, 3], [51, 81, 3], [54, 79, 2], [56, 83, 6],
      [64, 81, 4], [68, 84, 3], [72, 88, 4], [76, 86, 3],
      [80, 83, 4], [84, 79, 3], [88, 84, 4], [92, 81, 3],
      [96, 77, 3], [99, 81, 3], [102, 86, 5], [108, 84, 3],
      [112, 83, 3], [115, 84, 3], [118, 86, 4], [122, 79, 5],
    ],
    [[10, 91], [26, 86], [44, 93], [70, 89], [86, 88], [106, 89]],
    (bar, s) => {
      const roots: [number, number][] = [
        [36, 36], [35, 35], [33, 33], [41, 43],
        [41, 41], [40, 33], [38, 38], [43, 43],
      ];
      const r = s < 8 ? roots[bar][0] : roots[bar][1];
      if (s % 2 === 0) return [s % 4 === 0 ? r : r + 12, 1];
      return null;
    },
    (bar, s, st) => gmArcadeDrums(bar, s, st, true),
  ),
};

// R2: Timber S-Curve — Snappy Clav/Funk & Drawbar Organ (148 BPM)
const SCURVE_SONG: SongConfig = {
  bpm: 148,
  leadVoice: 'funk',
  chordVoice: 'organ',
  bassVoice: 'slap',
  steps: buildSteps(
    128,
    [
      [0, [59, 62, 66, 71], 3], [6, [59, 62, 66, 71], 3], [12, [59, 64, 67, 71], 3],
      [16, [57, 61, 66, 71], 3], [22, [57, 61, 66, 71], 3], [28, [57, 61, 67, 71], 3],
      [32, [59, 62, 66, 71], 3], [38, [59, 62, 66, 74], 3], [44, [59, 62, 66, 71], 3],
      [48, [60, 64, 67, 71], 6], [56, [59, 63, 69, 74], 6],
      [64, [60, 64, 67, 71], 6], [70, [60, 64, 67, 74], 6],
      [80, [59, 62, 66, 71], 6], [88, [57, 61, 64, 69], 6],
      [96, [57, 60, 64, 69], 6], [104, [59, 62, 66, 69], 6],
      [112, [60, 64, 67, 71], 6], [120, [59, 63, 69, 74], 6],
    ],
    [
      [0, 76, 2], [3, 79, 2], [6, 81, 3], [10, 79, 2], [12, 76, 3],
      [16, 78, 2], [19, 81, 3], [24, 76, 2], [27, 74, 2], [30, 71, 2],
      [32, 76, 2], [35, 79, 2], [38, 83, 4], [44, 81, 2], [46, 79, 2],
      [48, 84, 4], [52, 83, 3], [56, 82, 3], [60, 83, 3],
      [64, 84, 3], [67, 86, 3], [70, 88, 4], [76, 86, 3],
      [80, 83, 3], [83, 79, 3], [86, 81, 4], [92, 76, 3],
      [96, 81, 3], [99, 84, 3], [102, 83, 4], [108, 79, 3],
      [112, 84, 3], [115, 83, 3], [118, 81, 3], [122, 83, 5],
    ],
    [[8, 88], [22, 85], [42, 86], [74, 91], [90, 88], [106, 86]],
    (bar, s) => {
      const barRoots = [40, 45, 40, 36, 36, 40, 33, 36];
      const r = bar === 3 && s >= 8 ? 35 : bar === 5 && s >= 8 ? 45 : bar === 7 && s >= 8 ? 35 : barRoots[bar];
      if (s === 0 || s === 8) return [r, 2];
      if (s === 2 || s === 6) return [r + 12, 1];
      if (s === 4 || s === 14) return [r + 10, 1];
      if (s === 11) return [r + 7, 2];
      return null;
    },
    (bar, s, st) => {
      gmArcadeDrums(bar, s, st, true);
      if (s === 3 || s === 11) st.perc = 67;
    },
  ),
};

// R3: Seaside Pool — Tropical Resort Flute & Marimba Pop (140 BPM)
const SEASIDE_SONG: SongConfig = {
  bpm: 140,
  leadVoice: 'flute',
  chordVoice: 'epiano',
  bassVoice: 'slap',
  steps: buildSteps(
    128,
    [
      [0, [57, 61, 64, 68], 6], [6, [57, 61, 64, 68], 6], [12, [57, 61, 64, 71], 4],
      [16, [54, 57, 61, 68], 6], [22, [54, 57, 61, 68], 6], [28, [54, 57, 64, 68], 4],
      [32, [59, 62, 66, 73], 6], [38, [59, 62, 66, 73], 6], [44, [59, 62, 69, 73], 4],
      [48, [56, 59, 62, 68], 8], [56, [56, 59, 62, 71], 8],
      [64, [56, 59, 64, 68], 8], [72, [54, 58, 61, 66], 8],
      [80, [59, 62, 66, 73], 8], [88, [56, 59, 62, 68], 8],
      [96, [57, 61, 64, 71], 8], [104, [62, 66, 69, 73], 8],
      [112, [59, 62, 66, 73], 8], [120, [56, 62, 66, 73], 8],
    ],
    [
      [0, 80, 4], [4, 81, 3], [8, 85, 5], [14, 81, 2],
      [16, 80, 4], [20, 76, 3], [24, 73, 6],
      [32, 74, 3], [35, 76, 3], [38, 78, 4], [44, 81, 3],
      [48, 80, 4], [52, 83, 4], [56, 85, 6],
      [64, 88, 4], [68, 85, 3], [72, 82, 4], [76, 85, 3],
      [80, 86, 4], [84, 81, 3], [88, 80, 4], [92, 76, 3],
      [96, 81, 4], [100, 85, 3], [104, 86, 4], [108, 88, 3],
      [112, 85, 4], [116, 81, 3], [120, 83, 6],
    ],
    [
      [2, 88], [4, 92], [6, 93], [10, 88], [18, 85], [22, 92], [34, 86], [40, 93],
      [50, 88], [60, 95], [66, 92], [74, 90], [82, 93], [98, 93], [106, 90], [114, 88],
    ],
    (bar, s) => {
      const roots = [33, 42, 35, 40, 37, 35, 33, 35];
      const r = bar === 4 && s >= 8 ? 42 : bar === 5 && s >= 8 ? 40 : bar === 6 && s >= 8 ? 38 : bar === 7 && s >= 8 ? 40 : roots[bar];
      if (s === 0 || s === 8) return [r, 3];
      if (s === 6) return [r + 7, 2];
      if (s === 14) return [r + 12, 2];
      return null;
    },
    (bar, s, st) => {
      gmArcadeDrums(bar, s, st, false);
      if (s === 3 || s === 6 || s === 11) st.perc = s === 6 ? 72 : 68;
    },
  ),
};

// R4: Autumn Factory — Distortion Guitar Overdrive & Power Synth (154 BPM)
const AUTUMN_SONG: SongConfig = {
  bpm: 154,
  leadVoice: 'guitar',
  chordVoice: 'piano',
  bassVoice: 'synth',
  steps: buildSteps(
    128,
    [
      [0, [57, 62, 65, 69], 6], [8, [57, 62, 65, 69], 6],
      [16, [58, 62, 65, 70], 6], [24, [58, 62, 65, 72], 6],
      [32, [60, 64, 67, 72], 6], [40, [60, 64, 69, 72], 6],
      [48, [57, 60, 64, 69], 6], [56, [57, 61, 64, 69], 6],
      [64, [55, 58, 62, 67], 8], [72, [55, 58, 62, 69], 8],
      [80, [57, 62, 65, 69], 8], [88, [57, 60, 65, 69], 8],
      [96, [58, 62, 65, 70], 8], [104, [60, 64, 67, 72], 8],
      [112, [57, 62, 64, 69], 8], [120, [57, 61, 64, 69], 8],
    ],
    [
      [0, 74, 3], [3, 76, 3], [6, 77, 4], [12, 81, 4],
      [16, 82, 3], [19, 81, 3], [22, 77, 4], [28, 74, 4],
      [32, 76, 3], [35, 79, 3], [38, 84, 4], [44, 82, 4],
      [48, 81, 6], [56, 79, 3], [59, 81, 5],
      [64, 82, 4], [68, 86, 4], [72, 84, 4], [76, 82, 4],
      [80, 81, 4], [84, 86, 4], [88, 89, 6], [94, 88, 2],
      [96, 86, 4], [100, 84, 4], [104, 82, 4], [108, 81, 4],
      [112, 81, 4], [116, 82, 4], [120, 85, 6],
    ],
    [],
    (bar, s) => {
      const roots = [38, 34, 36, 33, 31, 38, 34, 33];
      const r = bar === 6 && s >= 8 ? 36 : roots[bar];
      return [s % 2 === 0 ? r : r + 12, 1];
    },
    (bar, s, st) => gmArcadeDrums(bar, s, st, true),
  ),
};

// R5: Toyblock Dirt — Playful GM Marimba & Organ Parade (140 BPM)
const TOYBLOCK_SONG: SongConfig = {
  bpm: 140,
  leadVoice: 'marimba',
  chordVoice: 'organ',
  bassVoice: 'bouncy',
  steps: buildSteps(
    128,
    [
      [2, [58, 62, 65, 70], 2], [6, [58, 62, 65, 70], 2], [10, [58, 62, 65, 70], 2], [14, [58, 62, 65, 70], 2],
      [18, [59, 62, 65, 67], 2], [22, [59, 62, 65, 67], 2], [26, [59, 62, 65, 67], 2], [30, [59, 62, 65, 67], 2],
      [34, [60, 63, 67, 70], 2], [38, [60, 63, 67, 70], 2], [42, [60, 63, 67, 70], 2], [46, [60, 63, 67, 70], 2],
      [50, [57, 60, 63, 69], 2], [54, [57, 60, 63, 69], 2], [58, [57, 60, 65, 69], 2], [62, [57, 60, 65, 69], 2],
      [66, [57, 62, 65, 69], 2], [70, [57, 62, 65, 69], 2], [74, [59, 62, 65, 67], 2], [78, [59, 62, 65, 67], 2],
      [82, [60, 63, 67, 70], 2], [86, [60, 63, 67, 70], 2], [90, [57, 60, 65, 69], 2], [94, [57, 60, 65, 69], 2],
      [98, [58, 62, 65, 70], 2], [102, [58, 62, 65, 70], 2], [106, [63, 67, 70, 74], 2], [110, [63, 67, 70, 74], 2],
      [114, [60, 63, 67, 72], 2], [118, [57, 60, 65, 69], 2], [120, [58, 62, 65, 70], 6],
    ],
    [
      [0, 82, 2], [2, 86, 2], [4, 89, 2], [6, 86, 2], [8, 84, 2], [10, 82, 2], [12, 77, 3],
      [16, 83, 2], [18, 86, 2], [20, 89, 3], [24, 86, 3], [28, 83, 3],
      [32, 84, 2], [34, 87, 2], [36, 91, 2], [38, 87, 2], [40, 86, 2], [42, 84, 2], [44, 79, 3],
      [48, 81, 2], [50, 84, 2], [52, 89, 3], [56, 87, 3], [60, 84, 3],
      [64, 89, 3], [68, 86, 3], [72, 89, 3], [76, 91, 3],
      [80, 87, 3], [84, 84, 3], [88, 87, 3], [92, 89, 3],
      [96, 94, 3], [100, 89, 3], [104, 91, 3], [108, 87, 3],
      [112, 84, 2], [114, 86, 2], [116, 87, 2], [118, 89, 2], [120, 94, 6],
    ],
    [[7, 94], [23, 95], [39, 96], [55, 93], [71, 98], [87, 96], [103, 98]],
    (bar, s) => {
      const walk: number[][] = [
        [34, 41, 34, 41], [31, 38, 31, 38], [36, 43, 36, 43], [29, 36, 33, 36],
        [38, 45, 31, 38], [36, 43, 29, 36], [34, 41, 39, 46], [36, 29, 34, 34],
      ];
      if (s % 4 === 0) return [walk[bar][s / 4], 3];
      return null;
    },
    (bar, s, st) => {
      gmArcadeDrums(bar, s, st, false);
      if (s === 2 || s === 6 || s === 11 || s === 14) st.perc = s % 4 === 2 ? 76 : 79;
    },
  ),
};

// R6: Snow & Ice — Sparkling Crystal Bell & Fast Breakbeat (156 BPM)
const SNOW_SONG: SongConfig = {
  bpm: 156,
  leadVoice: 'crystal',
  chordVoice: 'pad',
  bassVoice: 'synth',
  steps: buildSteps(
    128,
    [
      [0, [60, 63, 68, 72], 16], [16, [60, 65, 68, 75], 16],
      [32, [58, 63, 67, 74], 16], [48, [60, 63, 68, 70], 16],
      [64, [58, 61, 65, 72], 16], [80, [58, 63, 67, 72], 16],
      [96, [60, 65, 68, 75], 16], [112, [58, 63, 68, 72], 8], [120, [58, 63, 67, 70], 8],
    ],
    [
      [0, 84, 4], [4, 82, 3], [8, 80, 4], [12, 79, 4],
      [16, 80, 6], [24, 84, 4], [28, 87, 4],
      [32, 86, 4], [36, 84, 3], [40, 82, 4], [44, 79, 4],
      [48, 80, 8], [58, 84, 3], [61, 87, 3],
      [64, 89, 6], [70, 87, 3], [73, 84, 3], [76, 80, 4],
      [80, 87, 6], [86, 86, 3], [89, 82, 3], [92, 79, 4],
      [96, 84, 4], [100, 87, 4], [104, 89, 4], [108, 92, 4],
      [112, 91, 6], [118, 89, 3], [121, 86, 6],
    ],
    [
      [2, 92], [6, 96], [10, 91], [14, 92], [18, 92], [22, 96], [26, 99], [30, 96],
      [34, 94], [42, 94], [50, 92], [58, 99], [66, 97], [82, 94], [98, 96], [114, 98],
    ],
    (bar, s) => {
      const roots = [29, 37, 39, 32, 34, 36, 37, 39];
      const r = roots[bar];
      if (s === 0 || s === 10) return [r, 4];
      if (s === 6) return [r + 12, 2];
      if (s === 14) return [r + 7, 2];
      return null;
    },
    (bar, s, st) => gmArcadeDrums(bar, s, st, true),
  ),
};

// R7: Sunset Beach — Surf-Rock Guitar & Sunny Brass (150 BPM, G Major)
const BEACH_SONG: SongConfig = {
  bpm: 150,
  leadVoice: 'guitar',
  chordVoice: 'organ',
  bassVoice: 'slap',
  steps: buildSteps(
    128,
    [
      // G | Em7 | C | D7
      [0, [59, 62, 67, 71], 6], [6, [59, 62, 67, 71], 6],
      [16, [59, 62, 67, 74], 6], [22, [59, 64, 67, 71], 6],
      [32, [60, 64, 67, 72], 6], [38, [60, 64, 69, 72], 6],
      [48, [60, 66, 69, 74], 6], [56, [62, 66, 69, 74], 6],
      [64, [60, 64, 67, 72], 8], [72, [62, 66, 69, 74], 8],
      [80, [59, 62, 67, 74], 8], [88, [59, 64, 67, 71], 8],
      [96, [57, 60, 64, 69], 8], [104, [60, 64, 67, 72], 8],
      [112, [60, 66, 69, 74], 8], [120, [62, 66, 69, 76], 8],
    ],
    [
      [0, 79, 3], [3, 83, 3], [6, 86, 4], [10, 83, 3], [14, 79, 2],
      [16, 83, 3], [19, 86, 3], [22, 88, 5], [28, 86, 4],
      [32, 84, 3], [35, 81, 3], [38, 79, 4], [44, 84, 4],
      [48, 86, 4], [52, 84, 3], [56, 81, 6],
      [64, 84, 3], [67, 88, 3], [70, 86, 3], [74, 90, 5],
      [80, 91, 4], [84, 86, 4], [88, 88, 4], [92, 83, 4],
      [96, 81, 3], [99, 84, 3], [102, 88, 4], [108, 86, 4],
      [112, 86, 3], [115, 88, 3], [118, 90, 4], [122, 86, 5],
    ],
    [[12, 91], [42, 88], [78, 93], [110, 91]],
    (bar, s) => {
      const roots = [43, 40, 36, 38, 36, 43, 33, 38];
      const r = bar === 4 && s >= 8 ? 38 : bar === 5 && s >= 8 ? 40 : bar === 6 && s >= 8 ? 36 : roots[bar];
      if (s % 2 === 0) return [s % 4 === 0 ? r : r + 7, 1];
      return null;
    },
    (bar, s, st) => gmArcadeDrums(bar, s, st, true),
  ),
};

// R8: Midnight Highway — 90s Arcade Eurobeat Brass & 16th Octave Bass (160 BPM, C Minor)
const NIGHT_SONG: SongConfig = {
  bpm: 160,
  leadVoice: 'brass',
  chordVoice: 'piano',
  bassVoice: 'synth',
  steps: buildSteps(
    128,
    [
      // Cm | Ab | Bb | G7
      [0, [60, 63, 67, 72], 4], [6, [60, 63, 67, 72], 4], [12, [60, 63, 67, 74], 4],
      [16, [56, 60, 63, 68], 4], [22, [56, 60, 63, 72], 4], [28, [56, 60, 63, 68], 4],
      [32, [58, 62, 65, 70], 4], [38, [58, 62, 65, 74], 4], [44, [58, 62, 65, 70], 4],
      [48, [59, 62, 65, 71], 6], [56, [59, 62, 67, 74], 6],
      // Fm7 | Bb7 | Ebmaj7 - Abmaj7 | G7sus4 - G7
      [64, [60, 63, 65, 68], 8], [72, [60, 65, 68, 72], 8],
      [80, [58, 62, 65, 70], 8], [88, [58, 65, 70, 74], 8],
      [96, [58, 63, 67, 70], 8], [104, [56, 60, 63, 68], 8],
      [112, [60, 62, 67, 72], 8], [120, [59, 62, 67, 71], 8],
    ],
    [
      [0, 84, 3], [3, 86, 2], [5, 87, 3], [8, 86, 3], [12, 84, 3],
      [16, 87, 3], [19, 86, 2], [21, 84, 3], [24, 79, 6],
      [32, 82, 3], [35, 84, 2], [37, 86, 3], [40, 89, 4], [44, 86, 3],
      [48, 83, 6], [56, 86, 3], [59, 89, 4],
      [64, 89, 3], [67, 92, 3], [70, 89, 4], [76, 87, 3],
      [80, 86, 3], [83, 89, 3], [86, 86, 4], [92, 82, 3],
      [96, 87, 3], [99, 86, 3], [102, 84, 4], [108, 80, 3],
      [112, 84, 4], [116, 83, 4], [120, 86, 6],
    ],
    [[14, 91], [30, 87], [46, 94], [74, 96], [90, 94]],
    (bar, s) => {
      const roots = [36, 32, 34, 31, 29, 34, 39, 31];
      const r = bar === 6 && s >= 8 ? 32 : roots[bar];
      return [s % 2 === 0 ? r : r + 12, 1];
    },
    (bar, s, st) => gmArcadeDrums(bar, s, st, true),
  ),
};

// R9: Sakura Garden — Breezy Spring Calliope & Bright Piano J-Pop (144 BPM, Eb Major)
const SAKURA_SONG: SongConfig = {
  bpm: 144,
  leadVoice: 'calliope',
  chordVoice: 'piano',
  bassVoice: 'slap',
  steps: buildSteps(
    128,
    [
      // Ebmaj7 | Bb/D | Cm7 | Abmaj7 - Bb7
      [0, [58, 63, 67, 70], 8], [8, [58, 63, 67, 74], 8],
      [16, [58, 62, 65, 70], 8], [24, [58, 62, 65, 74], 8],
      [32, [60, 63, 67, 70], 8], [40, [60, 63, 67, 72], 8],
      [48, [56, 60, 63, 68], 8], [56, [58, 62, 65, 70], 8],
      [64, [56, 60, 63, 70], 8], [72, [58, 62, 65, 70], 8],
      [80, [55, 58, 63, 67], 8], [88, [60, 63, 67, 70], 8],
      [96, [56, 60, 63, 68], 8], [104, [56, 60, 65, 68], 8],
      [112, [58, 63, 65, 70], 8], [120, [58, 62, 65, 70], 8],
    ],
    [
      // Uplifting Japanese pentatonic-flavored spring melody
      [0, 79, 3], [3, 82, 3], [6, 87, 4], [12, 86, 4],
      [16, 82, 3], [19, 79, 3], [22, 77, 4], [28, 74, 4],
      [32, 75, 3], [35, 79, 3], [38, 82, 4], [44, 87, 4],
      [48, 84, 4], [52, 82, 3], [56, 86, 6],
      [64, 84, 3], [67, 87, 3], [70, 89, 4], [76, 86, 4],
      [80, 87, 3], [83, 82, 3], [86, 84, 4], [92, 79, 4],
      [96, 80, 3], [99, 84, 3], [102, 87, 4], [108, 91, 4],
      [112, 89, 4], [116, 87, 3], [120, 86, 6],
    ],
    [[10, 91], [26, 89], [42, 91], [74, 94], [90, 91], [106, 96]],
    (bar, s) => {
      const roots = [39, 38, 36, 32, 32, 31, 32, 34];
      const r = bar === 3 && s >= 8 ? 34 : bar === 4 && s >= 8 ? 34 : bar === 5 && s >= 8 ? 36 : roots[bar];
      if (s === 0 || s === 8) return [r, 3];
      if (s === 6 || s === 14) return [r + 12, 2];
      return null;
    },
    (bar, s, st) => gmArcadeDrums(bar, s, st, false),
  ),
};

// R10: Magma Crater — Volcanic Distortion Guitar & Power Riff (158 BPM, E Minor)
const VOLCANO_SONG: SongConfig = {
  bpm: 158,
  leadVoice: 'guitar',
  chordVoice: 'pad',
  bassVoice: 'synth',
  steps: buildSteps(
    128,
    [
      [0, [59, 64, 67, 71], 8], [8, [59, 64, 67, 71], 8],
      [16, [60, 64, 67, 72], 8], [24, [57, 60, 64, 69], 8],
      [32, [59, 62, 67, 71], 8], [40, [59, 62, 66, 71], 8],
      [48, [60, 64, 67, 71], 8], [56, [59, 63, 66, 71], 8],
      [64, [60, 64, 67, 72], 16],
      [80, [59, 64, 67, 71], 16],
      [96, [57, 60, 64, 69], 8], [104, [60, 64, 67, 72], 8],
      [112, [59, 64, 66, 71], 8], [120, [59, 63, 66, 71], 8],
    ],
    [
      [0, 76, 2], [2, 76, 2], [4, 79, 2], [6, 81, 3], [10, 83, 3], [14, 79, 2],
      [16, 84, 4], [20, 83, 3], [24, 81, 4], [28, 76, 4],
      [32, 79, 3], [35, 81, 3], [38, 83, 4], [44, 86, 4],
      [48, 84, 4], [52, 83, 3], [56, 83, 6],
      [64, 88, 4], [68, 86, 3], [72, 84, 4], [76, 88, 4],
      [80, 86, 4], [84, 83, 3], [88, 79, 6],
      [96, 81, 3], [99, 83, 3], [102, 84, 4], [108, 88, 4],
      [112, 87, 6], [120, 90, 6],
    ],
    [],
    (bar, s) => {
      const roots = [40, 36, 43, 36, 36, 40, 33, 35];
      const r = bar === 1 && s >= 8 ? 33 : bar === 3 && s >= 8 ? 35 : bar === 6 && s >= 8 ? 36 : roots[bar];
      return [s % 2 === 0 ? r : r + 12, 1];
    },
    (bar, s, st) => gmArcadeDrums(bar, s, st, true),
  ),
};

// R11: Candy Park — Cheerful Carnival Calliope & Organ Bounce (146 BPM, D Major)
const CANDY_SONG: SongConfig = {
  bpm: 146,
  leadVoice: 'calliope',
  chordVoice: 'organ',
  bassVoice: 'bouncy',
  steps: buildSteps(
    128,
    [
      [0, [62, 66, 69, 74], 4], [6, [62, 66, 69, 74], 4], [12, [62, 66, 69, 74], 4],
      [16, [59, 62, 67, 74], 4], [22, [59, 62, 67, 74], 4], [28, [59, 62, 67, 74], 4],
      [32, [61, 64, 69, 73], 4], [38, [61, 64, 69, 73], 4], [44, [61, 64, 69, 76], 4],
      [48, [62, 66, 69, 74], 6], [56, [61, 64, 69, 73], 6],
      [64, [59, 62, 67, 71], 6], [72, [61, 64, 69, 73], 6],
      [80, [62, 66, 69, 74], 6], [88, [59, 62, 66, 71], 6],
      [96, [59, 64, 67, 71], 6], [104, [61, 64, 69, 73], 6],
      [112, [62, 66, 69, 74], 6], [120, [61, 64, 69, 76], 6],
    ],
    [
      [0, 86, 2], [2, 88, 2], [4, 90, 3], [8, 86, 3], [12, 81, 3],
      [16, 83, 2], [18, 86, 2], [20, 91, 4], [26, 88, 3], [30, 86, 2],
      [32, 85, 2], [34, 88, 2], [36, 93, 4], [42, 88, 3], [46, 85, 2],
      [48, 86, 5], [56, 88, 3], [60, 85, 3],
      [64, 83, 3], [67, 86, 3], [70, 91, 4], [76, 88, 3],
      [80, 90, 3], [83, 86, 3], [86, 81, 4], [92, 86, 3],
      [96, 83, 3], [99, 86, 3], [102, 88, 4], [108, 93, 3],
      [112, 90, 6], [120, 93, 6],
    ],
    [[6, 93], [24, 95], [40, 97], [54, 93], [72, 93], [88, 93], [104, 95]],
    (bar, s) => {
      const roots = [38, 43, 33, 38, 43, 38, 40, 38];
      const r = bar === 3 && s >= 8 ? 33 : bar === 4 && s >= 8 ? 33 : bar === 5 && s >= 8 ? 35 : bar === 6 && s >= 8 ? 33 : bar === 7 && s >= 8 ? 33 : roots[bar];
      if (s % 4 === 0) return [r, 2];
      if (s % 4 === 2) return [r + 12, 2];
      return null;
    },
    (bar, s, st) => {
      gmArcadeDrums(bar, s, st, false);
      if (s === 6 || s === 14) st.perc = 78;
    },
  ),
};

// R12: Rainbow Sky — Grand Championship Finale Anthem (164 BPM, A Minor / C Major)
const RAINBOW_SONG: SongConfig = {
  bpm: 164,
  leadVoice: 'brass',
  chordVoice: 'piano',
  bassVoice: 'synth',
  steps: buildSteps(
    128,
    [
      // Am9 | Fmaj7 | G | Cmaj7 - E7
      [0, [60, 64, 69, 71], 6], [6, [60, 64, 69, 72], 6], [12, [60, 64, 69, 76], 4],
      [16, [60, 65, 69, 76], 6], [22, [60, 65, 69, 74], 6], [28, [60, 65, 69, 72], 4],
      [32, [59, 62, 67, 74], 6], [38, [59, 62, 67, 76], 6], [44, [59, 62, 67, 79], 4],
      [48, [60, 64, 67, 76], 8], [56, [59, 64, 68, 76], 8],
      // Fmaj7 | G | Em7 - Am7 | Dm7 - E7
      [64, [60, 65, 69, 76], 8], [72, [60, 65, 69, 77], 8],
      [80, [59, 62, 67, 74], 8], [88, [59, 65, 67, 79], 8],
      [96, [59, 64, 67, 76], 8], [104, [60, 64, 69, 76], 8],
      [112, [62, 65, 69, 77], 8], [120, [59, 64, 68, 76], 8],
    ],
    [
      [0, 81, 3], [3, 83, 2], [5, 84, 3], [8, 88, 4], [12, 84, 4],
      [16, 89, 4], [20, 88, 3], [24, 84, 4], [28, 81, 4],
      [32, 83, 3], [35, 84, 2], [37, 86, 3], [40, 91, 4], [44, 86, 4],
      [48, 88, 6], [56, 88, 3], [59, 92, 5],
      [64, 93, 4], [68, 91, 3], [72, 89, 4], [76, 88, 4],
      [80, 91, 4], [84, 89, 3], [88, 86, 4], [92, 91, 4],
      [96, 92, 4], [100, 91, 3], [104, 88, 4], [108, 84, 4],
      [112, 86, 4], [116, 89, 4], [120, 88, 6],
    ],
    [
      [2, 93], [10, 96], [18, 96], [26, 93], [34, 95], [42, 98], [50, 96], [62, 95],
      [66, 96], [74, 93], [82, 95], [90, 98], [98, 95], [106, 96], [114, 98], [124, 92],
    ],
    (bar, s) => {
      const roots = [33, 29, 31, 36, 29, 31, 40, 38];
      const r = bar === 3 && s >= 8 ? 40 : bar === 6 && s >= 8 ? 33 : bar === 7 && s >= 8 ? 40 : roots[bar];
      return [s % 2 === 0 ? r : r + 12, 1];
    },
    (bar, s, st) => gmArcadeDrums(bar, s, st, true),
  ),
};

const RACE_SONGS: Record<TrackTheme, SongConfig> = {
  forest: FOREST_SONG,
  s_curve: SCURVE_SONG,
  seaside: SEASIDE_SONG,
  autumn: AUTUMN_SONG,
  toyblock: TOYBLOCK_SONG,
  snow: SNOW_SONG,
  beach: BEACH_SONG,
  night: NIGHT_SONG,
  sakura: SAKURA_SONG,
  volcano: VOLCANO_SONG,
  candy: CANDY_SONG,
  rainbow: RAINBOW_SONG,
};

function createOverdriveCurve(): Float32Array<ArrayBuffer> {
  const samples = 256;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * 3.1);
  }
  return curve;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private overdriveCurve = createOverdriveCurve();

  // 2-Stroke Go-Kart Engine + Idle Putt-Putt LFO
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineIdleLfoGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Drift Slide & Brake Squeal Continuous Nodes
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;
  private brakeOsc: OscillatorNode | null = null;
  private brakeFilter: BiquadFilterNode | null = null;
  private brakeGain: GainNode | null = null;

  private bgmMode: BgmMode = 'none';
  private bgmStep = 0;
  private nextNoteTime = 0;
  private schedulerId: number | null = null;
  private finalLapFast = false;
  private muted = false;
  private lastKartHitTime = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.48, this.ctx.currentTime, 0.03);
    }
  }

  public setFinalLapMode(fast: boolean): void {
    this.finalLapFast = fast;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 14;
      this.compressor.ratio.value = 4.0;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.15;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.48;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Tight 90s GM Room Reverb (0.75s short crisp room reflection, never muddy!)
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createStereoReverbIR(0.75, 3.2);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.15;
      this.reverbNode.connect(this.compressor);
      this.reverbSend.connect(this.reverbNode);

      // Crisp Stereo Slap Delay
      this.delaySend = this.ctx.createGain();
      this.delaySend.gain.value = 0.16;
      const delayL = this.ctx.createDelay(0.5);
      const delayR = this.ctx.createDelay(0.5);
      delayL.delayTime.value = 0.18;
      delayR.delayTime.value = 0.27;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.2;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2800;
      const panL = this.ctx.createStereoPanner();
      const panR = this.ctx.createStereoPanner();
      panL.pan.value = -0.5;
      panR.pan.value = 0.5;

      this.delaySend.connect(lp);
      lp.connect(delayL);
      delayL.connect(panL);
      panL.connect(this.compressor);
      delayL.connect(delayR);
      delayR.connect(panR);
      panR.connect(this.compressor);
      delayR.connect(fb);
      fb.connect(lp);

      this.noiseBuffer = this.createWhiteNoiseBuffer(1.0);
      this.initContinuousNodes();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createStereoReverbIR(durationSec: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * durationSec);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay);
        const white = Math.random() * 2 - 1;
        prev = prev * 0.58 + white * 0.42;
        data[i] = prev * env * 0.65;
      }
    }
    return ir;
  }

  private createWhiteNoiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private initContinuousNodes(): void {
    if (!this.ctx || !this.compressor || !this.noiseBuffer) return;

    // 1. Authentic 100cc 2-Stroke Go-Kart Engine ("ボボボボ…" idle -> "ブィーーーン！" high-rev buzz!)
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const idleLfo = this.ctx.createOscillator();
    const idleLfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.value = 82;
    osc2.type = 'square';
    osc2.frequency.value = 41;

    // 15Hz idle putt-putt flutter
    idleLfo.type = 'sine';
    idleLfo.frequency.value = 15;
    idleLfoGain.gain.value = 18;
    idleLfo.connect(idleLfoGain);
    idleLfoGain.connect(osc1.frequency);

    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 2.4;
    gain.gain.value = 0;

    const osc2Sub = this.ctx.createGain();
    osc2Sub.gain.value = 0.45;

    osc1.connect(filter);
    osc2.connect(osc2Sub);
    osc2Sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);

    osc1.start();
    osc2.start();
    idleLfo.start();

    this.engineOsc1 = osc1;
    this.engineOsc2 = osc2;
    this.engineIdleLfoGain = idleLfoGain;
    this.engineFilter = filter;
    this.engineGain = gain;

    // 2. Cornering Drift Tire Slide ("キュルルル…")
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;
    noiseSrc.loop = true;

    const dFilter = this.ctx.createBiquadFilter();
    dFilter.type = 'bandpass';
    dFilter.frequency.value = 1550;
    dFilter.Q.value = 4.2;

    const dGain = this.ctx.createGain();
    dGain.gain.value = 0;

    noiseSrc.connect(dFilter);
    dFilter.connect(dGain);
    dGain.connect(this.compressor);
    noiseSrc.start();

    this.driftFilter = dFilter;
    this.driftGain = dGain;

    // 3. Hard-Braking Rubber Tire Lockup Squeal ("キィィィッ！")
    const bNoise = this.ctx.createBufferSource();
    bNoise.buffer = this.noiseBuffer;
    bNoise.loop = true;

    const bFilter = this.ctx.createBiquadFilter();
    bFilter.type = 'bandpass';
    bFilter.frequency.value = 2450;
    bFilter.Q.value = 9.5;

    const bOsc = this.ctx.createOscillator();
    bOsc.type = 'triangle';
    bOsc.frequency.value = 2380;
    const bOscGain = this.ctx.createGain();
    bOscGain.gain.value = 0.18;

    const bGain = this.ctx.createGain();
    bGain.gain.value = 0;

    bNoise.connect(bFilter);
    bFilter.connect(bGain);
    bOsc.connect(bOscGain);
    bOscGain.connect(bGain);
    bGain.connect(this.compressor);

    bNoise.start();
    bOsc.start();

    this.brakeOsc = bOsc;
    this.brakeFilter = bFilter;
    this.brakeGain = bGain;
  }

  public updateEngine(speed: number, active: boolean, boosting = false): void {
    if (
      !this.ctx ||
      !this.engineOsc1 ||
      !this.engineOsc2 ||
      !this.engineFilter ||
      !this.engineGain ||
      !this.engineIdleLfoGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      if (this.driftGain) this.driftGain.gain.setTargetAtTime(0, now, 0.04);
      if (this.brakeGain) this.brakeGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }
    const ratio = Math.min(1.28, speed / 270);
    // Energetic 100cc 2-stroke kart frequency sweep (72Hz idle -> 235Hz scream)
    const baseFreq = 72 + ratio * 155 + (boosting ? 34 : 0);
    const cutoff = 320 + ratio * 820 + (boosting ? 360 : 0);
    const vol = 0.024 + Math.min(1, ratio) * 0.026 + (boosting ? 0.012 : 0);
    // Idle putt-putt rattle fades out once moving!
    const idleFlutter = Math.max(0, 1 - ratio * 3.5) * 16;

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);
    this.engineIdleLfoGain.gain.setTargetAtTime(idleFlutter, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.045);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.045);
  }

  public updateDrift(skidIntensity: number, active: boolean): void {
    if (!this.ctx || !this.driftGain || !this.driftFilter) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted || skidIntensity < 0.32) {
      this.driftGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }
    const norm = Math.min(1, (skidIntensity - 0.32) / 0.68);
    this.driftFilter.frequency.setTargetAtTime(1400 + norm * 650, now, 0.05);
    this.driftGain.gain.setTargetAtTime(norm * 0.048, now, 0.04);
  }

  public updateBrakeSqueal(brakeIntensity: number, active: boolean): void {
    if (!this.ctx || !this.brakeGain || !this.brakeFilter || !this.brakeOsc) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted || brakeIntensity < 0.38) {
      this.brakeGain.gain.setTargetAtTime(0, now, 0.03);
      return;
    }
    const norm = Math.min(1, (brakeIntensity - 0.38) / 0.62);
    const pitch = 2250 + norm * 350;
    this.brakeFilter.frequency.setTargetAtTime(pitch, now, 0.04);
    this.brakeOsc.frequency.setTargetAtTime(pitch * 0.98, now, 0.04);
    this.brakeGain.gain.setTargetAtTime(norm * 0.058, now, 0.025);
  }

  public playHover(): void {
    this.playQuickNote(1174.66, 0.028, 'triangle', 0.05, 1396.91);
  }

  public playClick(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.scheduleFmMarimba(mtof(79), now, 0.1, 0.15);
    this.scheduleFmMarimba(mtof(86), now + 0.032, 0.14, 0.17);
  }

  public playHop(): void {
    this.playQuickNote(240, 0.08, 'sine', 0.16, 460);
  }

  /**
   * Rubbery Tire-Stack Bounce SE ("ボヨン！")
   */
  public playTireBounce(intensity = 0.75): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(295, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.17);

    gain.gain.setValueAtTime(0.32 * Math.max(0.4, intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  /**
   * Arcade Kart-vs-Kart Bumper Clash SE ("ガシャン！ / ボヨン・ガツン！")
   */
  public playKartHit(intensity = 0.8): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastKartHitTime < 85) return;
    this.lastKartHitTime = nowMs;

    const now = this.ctx.currentTime;
    const power = Math.max(0.38, Math.min(1.0, intensity));

    // 1. Springy rubber bumper bounce thump
    const bodyOsc = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(235 + power * 65, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(54, now + 0.15);
    bodyGain.gain.setValueAtTime(0.4 * power, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.compressor);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.17);

    // 2. FM Metallic Kart Frame Clang
    const car = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const clangGain = this.ctx.createGain();

    car.type = 'triangle';
    car.frequency.setValueAtTime(410 + power * 90, now);
    car.frequency.exponentialRampToValueAtTime(170, now + 0.11);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(960, now);
    modGain.gain.setValueAtTime(720 * power, now);
    modGain.gain.exponentialRampToValueAtTime(10, now + 0.08);

    clangGain.gain.setValueAtTime(0.25 * power, now);
    clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    mod.connect(modGain);
    modGain.connect(car.frequency);
    car.connect(clangGain);
    clangGain.connect(this.compressor);
    if (this.reverbSend) clangGain.connect(this.reverbSend);

    mod.start(now);
    car.start(now);
    mod.stop(now + 0.13);
    car.stop(now + 0.13);

    // 3. Crisp PCM-style crunch burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1600;
      bp.Q.value = 1.4;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.24 * power, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.compressor);
      src.start(now);
      src.stop(now + 0.075);
    }
  }

  public playBump(intensity = 0.6): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(138, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    gain.gain.setValueAtTime(0.24 * Math.min(1, intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playBoost(level: 1 | 2): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.8;
      filter.frequency.setValueAtTime(500, now);
      filter.frequency.exponentialRampToValueAtTime(level === 2 ? 2800 : 2100, now + 0.25);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(level === 2 ? 0.2 : 0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);
      src.start(now);
      src.stop(now + 0.34);
    }

    const notes = level === 2 ? [587.33, 880, 1174.66, 1760] : [523.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.scheduleCrystalBell(freq, now + i * 0.035, 0.22, 0.1);
    });
  }

  /**
   * Classic 90s Arcade Race Signal ("ピッ… ピッ… ピッ… ピッ… ピッ… パァーーーン！！")
   */
  public playSignal(high: boolean): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (high) {
      this.scheduleLeadVoice('brass', 880, now, 0.42, 0.18);
      this.scheduleLeadVoice('brass', 1108.73, now, 0.42, 0.13);
      this.scheduleLeadVoice('brass', 1318.51, now, 0.42, 0.14);
      this.scheduleCrash(now, 0.12);
    } else {
      this.scheduleCrystalBell(440, now, 0.16, 0.16);
      this.playQuickNote(440, 0.12, 'square', 0.06);
    }
  }

  public playLap(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.scheduleCrystalBell(659.25, now, 0.12, 0.15);
    this.scheduleCrystalBell(987.77, now + 0.065, 0.14, 0.16);
    this.scheduleCrystalBell(1318.51, now + 0.13, 0.24, 0.17);
  }

  public playFinalLap(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.scheduleLeadVoice('brass', n, now + idx * 0.068, 0.22, 0.16);
    });
  }

  public playGoal(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, idx) => {
      this.scheduleLeadVoice('brass', n, now + idx * 0.08, 0.3, 0.17);
    });
    this.scheduleCrash(now + 0.4, 0.14);
  }

  public startRaceBgm(theme: TrackTheme): void {
    this.startBgm(`race_${theme}`);
  }

  public startBgm(mode: BgmMode): void {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    this.bgmStep = 0;
    if (!mode.startsWith('race_')) {
      this.finalLapFast = false;
    }

    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (mode === 'none') return;

    if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    }
    this.schedulerId = window.setInterval(() => {
      this.runSequencer();
    }, 25);
  }

  private getActiveSong(): SongConfig {
    if (this.bgmMode === 'title') return TITLE_SONG;
    if (this.bgmMode === 'results') return RESULTS_SONG;
    if (this.bgmMode.startsWith('race_')) {
      const theme = this.bgmMode.slice(5) as TrackTheme;
      return RACE_SONGS[theme] ?? FOREST_SONG;
    }
    return TITLE_SONG;
  }

  private getStepDurationSec(song: SongConfig): number {
    const isRace = this.bgmMode.startsWith('race_');
    const bpm = isRace && this.finalLapFast ? song.bpm * 1.08 : song.bpm;
    return 60 / bpm / 4;
  }

  private runSequencer(): void {
    if (!this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    if (this.nextNoteTime < this.ctx.currentTime - 0.15) {
      this.nextNoteTime = this.ctx.currentTime + 0.02;
    }

    const song = this.getActiveSong();
    const scheduleAhead = 0.12;
    while (this.nextNoteTime < this.ctx.currentTime + scheduleAhead) {
      this.scheduleStep(song, this.bgmStep, this.nextNoteTime);
      this.nextNoteTime += this.getStepDurationSec(song);
      this.bgmStep++;
    }
  }

  private scheduleStep(song: SongConfig, stepIndex: number, time: number): void {
    if (this.muted) return;
    const step = song.steps[stepIndex % song.steps.length];
    const stepDur = this.getStepDurationSec(song);
    const isRace = this.bgmMode.startsWith('race_');
    const transpose = isRace && this.finalLapFast ? 2 : 0;

    if (step.lead !== undefined) {
      const dur = (step.leadLen ?? 2) * stepDur * 0.92;
      this.scheduleLeadVoice(song.leadVoice, mtof(step.lead + transpose), time, dur, 0.095);
    }

    if (step.arp !== undefined) {
      const arpFreq = mtof(step.arp + transpose);
      if (song.leadVoice === 'crystal') {
        this.scheduleCrystalBell(arpFreq, time, stepDur * 2.2, 0.055, 0.35);
      } else {
        this.scheduleFmMarimba(arpFreq, time, stepDur * 1.8, 0.068, -0.35);
      }
    }

    if (step.chord !== undefined) {
      const freqs = step.chord.map((n) => mtof(n + transpose));
      const dur = (step.chordLen ?? 4) * stepDur * 0.92;
      if (song.chordVoice === 'piano') {
        this.scheduleBrightPianoChord(freqs, time, dur, 0.044);
      } else if (song.chordVoice === 'epiano') {
        this.scheduleFmEpianoChord(freqs, time, dur, 0.042);
      } else if (song.chordVoice === 'organ') {
        this.scheduleDrawbarOrganChord(freqs, time, dur, 0.036);
      } else {
        this.scheduleWarmPadChord(freqs, time, dur, 0.032);
      }
    }

    if (step.bass !== undefined) {
      const dur = (step.bassLen ?? 2) * stepDur * 0.88;
      this.scheduleBassVoice(song.bassVoice, mtof(step.bass + transpose), time, dur, 0.145);
    }

    if (step.crash) {
      this.scheduleCrash(time, 0.11);
    }
    if (step.kick !== undefined) {
      this.scheduleKick(time, 0.25 * step.kick);
    }
    if (step.snare !== undefined) {
      this.scheduleSnare(time, 0.15 * step.snare);
    }
    if (step.tom !== undefined) {
      this.scheduleTom(step.tom, time, 0.18);
    }
    if (step.hat) {
      this.scheduleHiHat(time, step.hat === 'o', step.hat === 'o' ? 0.052 : 0.034);
    }
    if (step.perc !== undefined) {
      this.schedulePercussion(mtof(step.perc), time, 0.08);
    }
  }

  // =========================================================================
  // 90s ROLAND SC-55 / GENERAL MIDI INSPIRED INSTRUMENT SYNTHESIS
  // =========================================================================

  private scheduleLeadVoice(
    voice: LeadVoice,
    freq: number,
    time: number,
    duration: number,
    volume: number,
  ): void {
    if (!this.ctx || !this.compressor) return;

    if (voice === 'marimba') {
      this.scheduleFmMarimba(freq, time, Math.max(0.15, duration), volume * 1.48, 0.1);
      return;
    }
    if (voice === 'crystal') {
      this.scheduleCrystalBell(freq, time, Math.max(0.2, duration), volume * 1.22, 0.12);
      return;
    }
    if (voice === 'flute') {
      this.scheduleFmFlute(freq, time, duration, volume * 1.25);
      return;
    }
    if (voice === 'guitar') {
      this.scheduleDistortionGuitar(freq, time, duration, volume * 1.05);
      return;
    }

    // SC-55 Synth Brass / Calliope / Funk Lead
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = 0.12;

    if (voice === 'calliope') {
      osc1.type = 'square';
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, time);
      osc1.frequency.setValueAtTime(freq, time);
      osc1.detune.value = -5;
      osc2.detune.value = 5;
    } else {
      osc1.type = 'sawtooth';
      osc2.type = voice === 'funk' ? 'square' : 'sawtooth';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq, time);
      osc1.detune.value = -8;
      osc2.detune.value = 8;
    }

    if (duration > 0.18) {
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 5.8;
      lfoGain.gain.setValueAtTime(0, time);
      lfoGain.gain.linearRampToValueAtTime(9, time + 0.12);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.detune);
      lfoGain.connect(osc2.detune);
      lfo.start(time);
      lfo.stop(time + duration + 0.03);
    }

    filter.type = 'lowpass';
    filter.Q.value = voice === 'funk' ? 3.5 : 1.9;
    const peakCut = Math.min(5400, freq * 5.5);
    filter.frequency.setValueAtTime(voice === 'brass' ? freq * 2.0 : peakCut, time);
    if (voice === 'brass') {
      filter.frequency.exponentialRampToValueAtTime(peakCut, time + 0.025);
    }
    filter.frequency.exponentialRampToValueAtTime(Math.max(800, freq * 2.2), time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + (voice === 'brass' ? 0.015 : 0.008));
    gain.gain.setTargetAtTime(volume * 0.76, time + 0.04, 0.11);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.018);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(this.compressor);
    if (this.delaySend) pan.connect(this.delaySend);
    if (this.reverbSend) pan.connect(this.reverbSend);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.03);
    osc2.stop(time + duration + 0.03);
  }

  /**
   * GM Prog #29/#30 Overdriven / Distortion Guitar with WaveShaper Tube Saturation!
   */
  private scheduleDistortionGuitar(
    freq: number,
    time: number,
    duration: number,
    volume: number,
  ): void {
    if (!this.ctx || !this.compressor) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const preGain = this.ctx.createGain();
    const shaper = this.ctx.createWaveShaper();
    const cabFilter = this.ctx.createBiquadFilter();
    const outGain = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = 0.15;

    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq, time);
    osc2.detune.value = 7;

    if (duration > 0.18) {
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 6.0;
      lfoGain.gain.setValueAtTime(0, time);
      lfoGain.gain.linearRampToValueAtTime(14, time + 0.12);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.detune);
      lfoGain.connect(osc2.detune);
      lfo.start(time);
      lfo.stop(time + duration + 0.03);
    }

    preGain.gain.value = 1.4;
    shaper.curve = this.overdriveCurve;
    shaper.oversample = '2x';

    // Guitar speaker cabinet filter
    cabFilter.type = 'lowpass';
    cabFilter.frequency.setValueAtTime(2800, time);
    cabFilter.Q.value = 2.2;

    outGain.gain.setValueAtTime(0.0001, time);
    outGain.gain.linearRampToValueAtTime(volume * 0.78, time + 0.008);
    outGain.gain.setTargetAtTime(volume * 0.62, time + 0.04, 0.14);
    outGain.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.02);

    osc1.connect(preGain);
    osc2.connect(preGain);
    preGain.connect(shaper);
    shaper.connect(cabFilter);
    cabFilter.connect(outGain);
    outGain.connect(pan);
    pan.connect(this.compressor);
    if (this.delaySend) pan.connect(this.delaySend);
    if (this.reverbSend) pan.connect(this.reverbSend);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.03);
    osc2.stop(time + duration + 0.03);
  }

  /**
   * GM Prog #1/#2 Bright Acoustic Piano Comping Chords!
   */
  private scheduleBrightPianoChord(
    freqs: number[],
    time: number,
    duration: number,
    perVoiceVol: number,
  ): void {
    if (!this.ctx || !this.compressor) return;
    const bus = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = -0.22;

    bus.gain.setValueAtTime(0.0001, time);
    bus.gain.linearRampToValueAtTime(perVoiceVol, time + 0.005);
    bus.gain.exponentialRampToValueAtTime(perVoiceVol * 0.42, time + Math.min(0.18, duration * 0.6));
    bus.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.03);

    bus.connect(pan);
    pan.connect(this.compressor);
    if (this.reverbSend) pan.connect(this.reverbSend);

    for (const f of freqs) {
      // FM Bright Piano hammer & string harmonics (1:1 + 3:1 hammer strike)
      const car = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();

      car.type = 'triangle';
      car.frequency.setValueAtTime(f, time);
      mod.type = 'sine';
      mod.frequency.setValueAtTime(f * 3, time);
      modGain.gain.setValueAtTime(f * 1.35, time);
      modGain.gain.exponentialRampToValueAtTime(f * 0.08, time + 0.09);

      mod.connect(modGain);
      modGain.connect(car.frequency);
      car.connect(bus);

      mod.start(time);
      car.start(time);
      mod.stop(time + duration + 0.04);
      car.stop(time + duration + 0.04);
    }
  }

  private scheduleFmFlute(freq: number, time: number, duration: number, volume: number): void {
    if (!this.ctx || !this.compressor) return;
    const car = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    car.type = 'sine';
    car.frequency.setValueAtTime(freq, time);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2, time);

    modGain.gain.setValueAtTime(freq * 0.85, time);
    modGain.gain.exponentialRampToValueAtTime(freq * 0.35, time + duration);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 5.4;
    lfoGain.gain.setValueAtTime(0, time);
    lfoGain.gain.linearRampToValueAtTime(5, time + 0.12);
    lfo.connect(lfoGain);
    lfoGain.connect(car.frequency);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.028);
    gain.gain.setTargetAtTime(volume * 0.8, time + 0.06, 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.03);

    mod.connect(modGain);
    modGain.connect(car.frequency);
    car.connect(gain);
    gain.connect(this.compressor);
    if (this.delaySend) gain.connect(this.delaySend);
    if (this.reverbSend) gain.connect(this.reverbSend);

    lfo.start(time);
    mod.start(time);
    car.start(time);
    lfo.stop(time + duration + 0.05);
    mod.stop(time + duration + 0.05);
    car.stop(time + duration + 0.05);
  }

  private scheduleFmMarimba(
    freq: number,
    time: number,
    duration: number,
    volume: number,
    panVal = 0,
  ): void {
    if (!this.ctx || !this.compressor) return;
    const car = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const gain = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = panVal;

    car.type = 'sine';
    car.frequency.setValueAtTime(freq, time);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 4, time);
    modGain.gain.setValueAtTime(freq * 2.2, time);
    modGain.gain.exponentialRampToValueAtTime(1, time + 0.045);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    mod.connect(modGain);
    modGain.connect(car.frequency);
    car.connect(gain);
    gain.connect(pan);
    pan.connect(this.compressor);
    if (this.reverbSend) pan.connect(this.reverbSend);

    mod.start(time);
    car.start(time);
    mod.stop(time + duration + 0.02);
    car.stop(time + duration + 0.02);
  }

  private scheduleCrystalBell(
    freq: number,
    time: number,
    duration: number,
    volume: number,
    panVal = 0,
  ): void {
    if (!this.ctx || !this.compressor) return;
    const car = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const gain = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = panVal;

    car.type = 'sine';
    car.frequency.setValueAtTime(freq, time);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 3.0, time);
    modGain.gain.setValueAtTime(freq * 1.6, time);
    modGain.gain.exponentialRampToValueAtTime(freq * 0.15, time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.05);

    mod.connect(modGain);
    modGain.connect(car.frequency);
    car.connect(gain);
    gain.connect(pan);
    pan.connect(this.compressor);
    if (this.delaySend) pan.connect(this.delaySend);
    if (this.reverbSend) pan.connect(this.reverbSend);

    mod.start(time);
    car.start(time);
    mod.stop(time + duration + 0.06);
    car.stop(time + duration + 0.06);
  }

  private scheduleFmEpianoChord(
    freqs: number[],
    time: number,
    duration: number,
    perVoiceVol: number,
  ): void {
    if (!this.ctx || !this.compressor) return;
    const bus = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = -0.22;

    bus.gain.setValueAtTime(0.0001, time);
    bus.gain.linearRampToValueAtTime(perVoiceVol, time + 0.008);
    bus.gain.exponentialRampToValueAtTime(perVoiceVol * 0.45, time + duration * 0.55);
    bus.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.04);

    bus.connect(pan);
    pan.connect(this.compressor);
    if (this.reverbSend) pan.connect(this.reverbSend);

    for (const f of freqs) {
      const car = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();

      car.type = 'sine';
      car.frequency.setValueAtTime(f, time);
      mod.type = 'sine';
      mod.frequency.setValueAtTime(f * 2, time);
      modGain.gain.setValueAtTime(f * 0.9, time);
      modGain.gain.exponentialRampToValueAtTime(f * 0.12, time + Math.min(0.25, duration));

      mod.connect(modGain);
      modGain.connect(car.frequency);
      car.connect(bus);

      mod.start(time);
      car.start(time);
      mod.stop(time + duration + 0.05);
      car.stop(time + duration + 0.05);
    }
  }

  private scheduleDrawbarOrganChord(
    freqs: number[],
    time: number,
    duration: number,
    perVoiceVol: number,
  ): void {
    if (!this.ctx || !this.compressor) return;
    const bus = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = -0.25;

    bus.gain.setValueAtTime(0.0001, time);
    bus.gain.linearRampToValueAtTime(perVoiceVol, time + 0.01);
    bus.gain.setValueAtTime(perVoiceVol * 0.85, time + Math.max(0.02, duration - 0.03));
    bus.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.02);

    bus.connect(pan);
    pan.connect(this.compressor);
    if (this.reverbSend) pan.connect(this.reverbSend);

    for (const f of freqs) {
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(f, time);
      o2.frequency.setValueAtTime(f * 2, time);
      o2.detune.value = 5;
      g2.gain.value = 0.35;

      o1.connect(bus);
      o2.connect(g2);
      g2.connect(bus);
      o1.start(time);
      o2.start(time);
      o1.stop(time + duration + 0.03);
      o2.stop(time + duration + 0.03);
    }
  }

  private scheduleWarmPadChord(
    freqs: number[],
    time: number,
    duration: number,
    perVoiceVol: number,
  ): void {
    if (!this.ctx || !this.compressor) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1550, time);

    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(0.0001, time);
    bus.gain.linearRampToValueAtTime(perVoiceVol, time + 0.05);
    bus.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.05);

    filter.connect(bus);
    bus.connect(this.compressor);
    if (this.reverbSend) bus.connect(this.reverbSend);

    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freqs[i], time);
      osc.detune.value = i % 2 === 0 ? -8 : 8;
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.06);
    }
  }

  private scheduleBassVoice(
    voice: BassVoice,
    freq: number,
    time: number,
    duration: number,
    volume: number,
  ): void {
    if (!this.ctx || !this.compressor) return;

    if (voice === 'slap' || voice === 'bouncy') {
      const car = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      car.type = 'sine';
      car.frequency.setValueAtTime(freq, time);
      mod.type = 'triangle';
      mod.frequency.setValueAtTime(voice === 'slap' ? freq * 2 : freq, time);

      modGain.gain.setValueAtTime(voice === 'slap' ? freq * 2.8 : freq * 1.4, time);
      modGain.gain.exponentialRampToValueAtTime(freq * 0.22, time + 0.06);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(volume * 1.15, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.018);

      mod.connect(modGain);
      modGain.connect(car.frequency);
      car.connect(gain);
      gain.connect(this.compressor);

      mod.start(time);
      car.start(time);
      mod.stop(time + duration + 0.025);
      car.stop(time + duration + 0.025);
      return;
    }

    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(1150, time);
    filter.frequency.exponentialRampToValueAtTime(200, time + Math.min(0.13, duration));

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.015);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);

    osc.start(time);
    sub.start(time);
    osc.stop(time + duration + 0.02);
    sub.stop(time + duration + 0.02);
  }

  private scheduleKick(time: number, volume: number): void {
    if (!this.ctx || !this.compressor) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(158, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.08);

    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  private scheduleSnare(time: number, volume: number): void {
    if (!this.ctx || !this.compressor) return;

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2200;
      filter.Q.value = 0.85;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);
      if (this.reverbSend && volume > 0.06) {
        gain.connect(this.reverbSend);
      }
      src.start(time);
      src.stop(time + 0.13);
    }

    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(215, time);
    osc.frequency.exponentialRampToValueAtTime(112, time + 0.055);
    oscGain.gain.setValueAtTime(volume * 0.74, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.065);
    osc.connect(oscGain);
    oscGain.connect(this.compressor);
    osc.start(time);
    osc.stop(time + 0.075);
  }

  private scheduleTom(pitch: 'h' | 'm' | 'l', time: number, volume: number): void {
    if (!this.ctx || !this.compressor) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = pitch === 'h' ? -0.35 : pitch === 'm' ? 0.0 : 0.35;

    const startF = pitch === 'h' ? 235 : pitch === 'm' ? 175 : 130;
    const endF = pitch === 'h' ? 105 : pitch === 'm' ? 80 : 58;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startF, time);
    osc.frequency.exponentialRampToValueAtTime(endF, time + 0.12);

    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    osc.connect(gain);
    gain.connect(pan);
    pan.connect(this.compressor);
    if (this.reverbSend) pan.connect(this.reverbSend);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  private scheduleCrash(time: number, volume: number): void {
    if (!this.ctx || !this.compressor || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4800;

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = -0.3;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.55);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(pan);
    pan.connect(this.compressor);
    if (this.reverbSend) pan.connect(this.reverbSend);
    src.start(time);
    src.stop(time + 0.58);
  }

  private scheduleHiHat(time: number, open: boolean, volume: number): void {
    if (!this.ctx || !this.compressor || !this.noiseBuffer) return;
    const dur = open ? 0.13 : 0.035;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7200;

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = 0.28;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  private schedulePercussion(freq: number, time: number, volume: number): void {
    if (!this.ctx || !this.compressor) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = -0.32;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.15, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.85, time + 0.055);

    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.065);

    osc.connect(gain);
    gain.connect(pan);
    pan.connect(this.compressor);
    if (this.reverbSend) pan.connect(this.reverbSend);
    osc.start(time);
    osc.stop(time + 0.07);
  }

  private playQuickNote(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    endFreq?: number,
  ): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }
}

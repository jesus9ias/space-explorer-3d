import type { StingId } from '../../src/content/audio';
import type { TrackId } from '../../src/content/types';
import {
  closeSeam,
  decay,
  highPass,
  lowPass,
  midiToHz,
  mix,
  noise,
  normalize,
  SAMPLE_RATE,
  silence,
  tone,
  type Sound,
} from './dsp';

const PEAK = 0.8;
const BEATS_PER_BAR = 4;

type Timbre = 'bell' | 'pluck' | 'glass';

interface Composition {
  bpm: number;
  bars: number;
  /** One chord per bar, repeated as needed. Each chord is a list of MIDI notes. */
  chords: readonly (readonly number[])[];
  pad: { gain: number; cutoff: number };
  /** Beats between notes, and which chord notes it plays in turn. */
  arp?: { every: number; pattern: readonly number[]; octave: number; gain: number; voice: Timbre };
  /** Beats where the root plays, in one bar. */
  bass?: { beats: readonly number[]; gain: number; octave: number };
  kick?: { beats: readonly number[]; gain: number };
  snare?: { beats: readonly number[]; gain: number };
  hat?: { every: number; gain: number };
  air?: { gain: number; cutoff: number };
  /** The bar where each layer comes in, so that a track can grow. Every layer plays from bar 0 otherwise. */
  enter?: Partial<Record<Layer, number>>;
}

type Layer = 'arp' | 'bass' | 'kick' | 'snare' | 'hat';

// C4 is 60. Chords are written out, so that each mood is plain to read.
const COMPOSITIONS: Record<TrackId, Composition> = {
  // The new mission: a low, tense pulse that grows, one layer at a time, until the wormhole.
  // D minor, i-VI-III-VII, and long enough to last the whole transmission before it loops.
  outro: {
    bpm: 96,
    bars: 24,
    chords: [
      [50, 57, 62, 65],
      [46, 53, 62, 65],
      [41, 53, 57, 65],
      [48, 55, 60, 64],
    ],
    pad: { gain: 0.6, cutoff: 900 },
    arp: { every: 0.5, pattern: [0, 2, 1, 3, 2, 1, 3, 2], octave: 12, gain: 0.24, voice: 'pluck' },
    bass: { beats: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], gain: 0.42, octave: -12 },
    kick: { beats: [0, 1, 2, 3], gain: 0.55 },
    snare: { beats: [1, 3], gain: 0.2 },
    hat: { every: 0.5, gain: 0.05 },
    air: { gain: 0.05, cutoff: 1200 },
    enter: { hat: 4, arp: 8, kick: 8, snare: 16 },
  },
  // The final ending (spec 8.2): restrained above Xaugora, then opening up on the way home and
  // resolving under the credits. D major, I-V-vi-IV and then IV-V-I, one layer at a time.
  homecoming: {
    bpm: 76,
    bars: 16,
    chords: [
      [50, 57, 62, 66],
      [45, 57, 61, 64],
      [47, 54, 62, 66],
      [43, 55, 59, 62],
      [43, 55, 59, 64],
      [45, 57, 61, 64],
      [50, 57, 62, 66],
      [50, 57, 62, 69],
    ],
    pad: { gain: 0.6, cutoff: 1100 },
    arp: { every: 0.5, pattern: [0, 2, 3, 2, 1, 2, 3, 2], octave: 12, gain: 0.26, voice: 'bell' },
    bass: { beats: [0, 2, 2.5], gain: 0.38, octave: -12 },
    kick: { beats: [0, 2], gain: 0.4 },
    snare: { beats: [3], gain: 0.14 },
    hat: { every: 1, gain: 0.035 },
    air: { gain: 0.03, cutoff: 1800 },
    enter: { bass: 2, arp: 4, hat: 8, kick: 8, snare: 12 },
  },
  // Warm and resolved: the story seems to end well. C major, closing on the dominant each time.
  farewell: {
    bpm: 66,
    bars: 8,
    chords: [
      [48, 55, 64, 67],
      [47, 55, 62, 67],
      [45, 52, 60, 64],
      [43, 52, 59, 64],
      [41, 53, 60, 65],
      [40, 55, 60, 67],
      [38, 53, 57, 62],
      [43, 50, 59, 65],
    ],
    pad: { gain: 0.65, cutoff: 1000 },
    arp: { every: 1, pattern: [0, 2, 3, 2], octave: 12, gain: 0.3, voice: 'bell' },
    bass: { beats: [0, 2], gain: 0.34, octave: -12 },
    air: { gain: 0.03, cutoff: 1600 },
  },
  // Calm, wide, hopeful.
  menu: {
    bpm: 72,
    bars: 8,
    chords: [
      [48, 55, 59, 64],
      [45, 52, 60, 64],
      [41, 53, 57, 64],
      [43, 55, 59, 62],
    ],
    pad: { gain: 0.6, cutoff: 900 },
    arp: { every: 1, pattern: [3, 2, 1, 2], octave: 12, gain: 0.32, voice: 'bell' },
    bass: { beats: [0], gain: 0.35, octave: -12 },
  },
  // Curious, light.
  discovery: {
    bpm: 96,
    bars: 8,
    chords: [
      [50, 57, 62, 66],
      [43, 55, 62, 67],
      [47, 54, 62, 66],
      [45, 52, 61, 64],
    ],
    pad: { gain: 0.3, cutoff: 1100 },
    arp: { every: 0.5, pattern: [1, 2, 3, 2, 3, 1, 2, 3], octave: 12, gain: 0.3, voice: 'pluck' },
    bass: { beats: [0, 2.5], gain: 0.4, octave: -12 },
    hat: { every: 1, gain: 0.05 },
  },
  // Tense, low percussion.
  heat: {
    bpm: 84,
    bars: 8,
    chords: [
      [40, 47, 52, 55],
      [41, 48, 53, 57],
      [40, 47, 52, 55],
      [38, 45, 50, 53],
    ],
    pad: { gain: 0.45, cutoff: 500 },
    bass: { beats: [0, 0.75, 1.5, 3], gain: 0.55, octave: -12 },
    kick: { beats: [0, 1.5, 2, 3.5], gain: 0.7 },
    snare: { beats: [3], gain: 0.16 },
  },
  // Sparse, glassy, cold.
  ice: {
    bpm: 56,
    bars: 8,
    chords: [
      [57, 64, 72],
      [53, 64, 72],
      [50, 65, 69],
      [52, 64, 71],
    ],
    pad: { gain: 0.32, cutoff: 1400 },
    arp: { every: 2, pattern: [2, 1], octave: 24, gain: 0.34, voice: 'glass' },
  },
  // Dry, slow, windy.
  dust: {
    bpm: 66,
    bars: 8,
    chords: [
      [50, 57, 62, 65],
      [48, 55, 60, 64],
      [50, 57, 62, 65],
      [43, 55, 59, 62],
    ],
    pad: { gain: 0.25, cutoff: 700 },
    arp: { every: 1, pattern: [0, 2, 1, 3], octave: 12, gain: 0.34, voice: 'pluck' },
    bass: { beats: [0], gain: 0.4, octave: -12 },
    air: { gain: 0.1, cutoff: 900 },
  },
  // Uneasy, pulsing.
  hazard: {
    bpm: 100,
    bars: 8,
    chords: [
      [47, 54, 59, 62],
      [48, 55, 60, 64],
      [47, 54, 59, 62],
      [42, 54, 57, 60],
    ],
    pad: { gain: 0.34, cutoff: 650 },
    arp: { every: 1.5, pattern: [3, 2], octave: 12, gain: 0.2, voice: 'glass' },
    bass: { beats: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], gain: 0.4, octave: -12 },
    kick: { beats: [0, 2], gain: 0.4 },
  },
  // Strange, shimmering.
  wonder: {
    bpm: 76,
    bars: 8,
    chords: [
      [54, 61, 65, 70],
      [52, 59, 63, 68],
      [50, 57, 61, 66],
      [52, 59, 64, 68],
    ],
    pad: { gain: 0.4, cutoff: 1300 },
    arp: { every: 0.5, pattern: [3, 1, 2, 0, 3, 2], octave: 24, gain: 0.2, voice: 'glass' },
  },
  // Fast, driving.
  storm: {
    bpm: 140,
    bars: 16,
    chords: [
      [48, 55, 60, 63],
      [44, 51, 60, 63],
      [51, 58, 63, 67],
      [46, 53, 62, 65],
    ],
    pad: { gain: 0.26, cutoff: 1000 },
    arp: { every: 0.5, pattern: [0, 1, 2, 3, 2, 1, 2, 3], octave: 12, gain: 0.2, voice: 'pluck' },
    bass: { beats: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], gain: 0.42, octave: -12 },
    kick: { beats: [0, 1, 2, 3], gain: 0.6 },
    snare: { beats: [1, 3], gain: 0.22 },
    hat: { every: 0.5, gain: 0.06 },
  },
  // Region II, spec 18.11. Far from home: wide, uneasy and slow to resolve.
  // A minor with a raised fourth, i-iv#-VI-v.
  frontier: {
    bpm: 84,
    bars: 16,
    chords: [
      [45, 52, 60, 64],
      [51, 57, 60, 63],
      [41, 53, 57, 60],
      [40, 52, 59, 64],
    ],
    pad: { gain: 0.55, cutoff: 900 },
    arp: { every: 0.75, pattern: [0, 3, 2, 1, 3, 2], octave: 12, gain: 0.2, voice: 'glass' },
    bass: { beats: [0, 2.5], gain: 0.35, octave: -12 },
    hat: { every: 1, gain: 0.04 },
    air: { gain: 0.06, cutoff: 1500 },
  },
  // The Xaugork close in: low, insistent, martial. E Phrygian, i-II-i-VII.
  siege: {
    bpm: 112,
    bars: 16,
    chords: [
      [40, 47, 52, 55],
      [41, 48, 53, 57],
      [40, 47, 52, 55],
      [38, 45, 50, 53],
    ],
    pad: { gain: 0.35, cutoff: 800 },
    arp: { every: 0.5, pattern: [0, 0, 2, 1, 0, 0, 3, 2], octave: 12, gain: 0.16, voice: 'pluck' },
    bass: { beats: [0, 0.75, 1.5, 2, 2.75, 3.5], gain: 0.45, octave: -12 },
    kick: { beats: [0, 0.75, 1.5, 2, 3], gain: 0.55 },
    snare: { beats: [1, 3], gain: 0.18 },
    hat: { every: 0.25, gain: 0.04 },
  },
  // The Warlord: the siege's key, faster and heavier, with the bass driving every half beat.
  // E Phrygian, i-II-VII-i.
  warlord: {
    bpm: 132,
    bars: 16,
    chords: [
      [40, 47, 52, 55],
      [41, 48, 53, 57],
      [38, 45, 50, 53],
      [40, 47, 52, 55],
    ],
    pad: { gain: 0.4, cutoff: 1100 },
    arp: { every: 0.25, pattern: [0, 2, 1, 3, 0, 2, 3, 1], octave: 12, gain: 0.17, voice: 'pluck' },
    bass: { beats: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], gain: 0.5, octave: -12 },
    kick: { beats: [0, 0.5, 1, 2, 2.5, 3], gain: 0.6 },
    snare: { beats: [1, 3], gain: 0.24 },
    hat: { every: 0.25, gain: 0.05 },
  },
};

function padNote(note: number, seconds: number, cutoff: number): Sound {
  const hz = midiToHz(note);
  const body = silence(seconds);
  // Two slightly detuned voices, which is what makes a pad feel wide.
  for (const detune of [0.997, 1.003]) {
    mix(body, tone(seconds, hz * detune, [1, 0.45, 0.25, 0.12, 0.08]), 0, 0.5);
  }
  const fadeIn = seconds * 0.3;
  const fadeOut = seconds * 0.3;
  const shaped = body.map((value, i) => {
    const t = i / SAMPLE_RATE;
    return value * Math.min(1, t / fadeIn, (seconds - t) / fadeOut);
  });
  return lowPass(shaped, cutoff);
}

function melodic(note: number, voice: Timbre): Sound {
  const hz = midiToHz(note);
  switch (voice) {
    case 'bell':
      return decay(tone(2.4, hz, [1, 0.25, 0, 0.12]), 0.004, 0.6);
    case 'pluck':
      return lowPass(decay(tone(1.2, hz, [1, 0.5, 0.3, 0.15]), 0.002, 0.18), 3200);
    case 'glass':
      return decay(tone(3, hz, [1, 0, 0.3, 0, 0, 0.15]), 0.002, 0.9);
  }
}

function kick(): Sound {
  return decay(
    tone(0.35, (t) => 45 + 70 * 0.5 ** (t / 0.03)),
    0.001,
    0.08,
  );
}

function snare(seed: number): Sound {
  const body = decay(tone(0.2, 190), 0.001, 0.04);
  const hiss = decay(highPass(noise(0.25, seed), 1500), 0.001, 0.05);
  const out = silence(0.25);
  mix(out, body, 0, 0.5);
  mix(out, hiss, 0, 0.7);
  return out;
}

function hat(seed: number): Sound {
  return decay(highPass(noise(0.08, seed), 5000), 0.001, 0.012);
}

/** Everything is mixed with wrap, so that the tails of the last bar sound at the start. */
function renderTrack(music: Composition, seed: number): Sound {
  const beat = 60 / music.bpm;
  const bar = beat * BEATS_PER_BAR;
  const out = silence(bar * music.bars);
  const addAt = (sound: Sound, at: number, gain: number) => mix(out, sound, at, gain, true);
  const kickSound = kick();
  const snareSound = snare(seed + 1);
  const hatSound = hat(seed + 2);

  const plays = (layer: Layer, b: number) => b >= (music.enter?.[layer] ?? 0);

  for (let b = 0; b < music.bars; b++) {
    const start = b * bar;
    const chord = music.chords[b % music.chords.length]!;

    for (const note of chord) {
      addAt(padNote(note, bar * 1.25, music.pad.cutoff), start, music.pad.gain * 0.3);
    }

    if (music.arp && plays('arp', b)) {
      const { every, pattern, octave, gain, voice } = music.arp;
      const steps = Math.round(BEATS_PER_BAR / every);
      for (let s = 0; s < steps; s++) {
        const index = pattern[(s + b * steps) % pattern.length]!;
        const note = chord[index % chord.length]! + octave;
        addAt(melodic(note, voice), start + s * every * beat, gain);
      }
    }

    if (music.bass && plays('bass', b)) {
      const root = chord[0]! + music.bass.octave;
      for (const at of music.bass.beats) {
        const body = lowPass(decay(tone(beat, midiToHz(root), [1, 0.4]), 0.005, 0.25), 500);
        addAt(body, start + at * beat, music.bass.gain);
      }
    }

    for (const at of plays('kick', b) ? (music.kick?.beats ?? []) : []) {
      addAt(kickSound, start + at * beat, music.kick!.gain);
    }
    for (const at of plays('snare', b) ? (music.snare?.beats ?? []) : []) {
      addAt(snareSound, start + at * beat, music.snare!.gain);
    }
    if (music.hat && plays('hat', b)) {
      for (let at = 0; at < BEATS_PER_BAR; at += music.hat.every) {
        addAt(hatSound, start + at * beat, music.hat.gain);
      }
    }
  }

  if (music.air) {
    const wind = lowPass(noise(out.length / SAMPLE_RATE, seed + 3), music.air.cutoff);
    const period = out.length;
    // A slow swell that ends where it began, and fades to nothing at the seam.
    mix(
      out,
      wind.map((value, i) => value * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / period))),
      0,
      music.air.gain * 4,
    );
  }
  return normalize(out, PEAK);
}

export const renderMusic = (track: TrackId, seed: number): Sound =>
  closeSeam(renderTrack(COMPOSITIONS[track], seed));

const STINGS: Record<StingId, readonly (readonly [number, number])[]> = {
  // A rising major arpeggio that rests on its top note.
  complete: [
    [60, 0],
    [64, 0.16],
    [67, 0.32],
    [72, 0.48],
    [76, 0.64],
  ],
  // A falling minor line.
  failure: [
    [64, 0],
    [63, 0.3],
    [60, 0.6],
    [56, 0.95],
  ],
};

export function renderSting(id: StingId): Sound {
  const out = silence(3.5);
  for (const [note, at] of STINGS[id]) {
    const voice =
      id === 'complete'
        ? decay(tone(2.8, midiToHz(note), [1, 0.4, 0.2]), 0.005, 0.5)
        : lowPass(decay(tone(2.4, midiToHz(note - 12), [1, 0.6, 0.35]), 0.01, 0.6), 900);
    mix(out, voice, at);
  }
  return normalize(out, PEAK);
}

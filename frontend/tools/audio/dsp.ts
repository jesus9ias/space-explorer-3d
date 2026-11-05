export const SAMPLE_RATE = 22050;

export type Sound = Float32Array;

export const silence = (seconds: number): Sound =>
  new Float32Array(Math.round(seconds * SAMPLE_RATE));

/** A small deterministic generator, so that the same run writes the same files. */
export function createNoise(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state / 2 ** 32) * 2 - 1;
  };
}

export const midiToHz = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** Adds a sound at a time. With wrap, what passes the end continues at the start, as a loop does. */
export function mix(target: Sound, sound: Sound, atSeconds: number, gain = 1, wrap = false): void {
  const start = Math.round(atSeconds * SAMPLE_RATE);
  for (let i = 0; i < sound.length; i++) {
    let at = start + i;
    if (at >= target.length) {
      if (!wrap) return;
      at %= target.length;
    }
    target[at]! += sound[i]! * gain;
  }
}

/** One-pole low-pass, whose cutoff may change over time. */
export function lowPass(sound: Sound, cutoffHz: number | ((t: number) => number)): Sound {
  const out = new Float32Array(sound.length);
  const cutoff = typeof cutoffHz === 'function' ? cutoffHz : () => cutoffHz;
  let y = 0;
  for (let i = 0; i < sound.length; i++) {
    const a = 1 - Math.exp((-2 * Math.PI * cutoff(i / SAMPLE_RATE)) / SAMPLE_RATE);
    y += a * (sound[i]! - y);
    out[i] = y;
  }
  return out;
}

export function highPass(sound: Sound, cutoffHz: number): Sound {
  const low = lowPass(sound, cutoffHz);
  return sound.map((value, i) => value - low[i]!);
}

export function noise(seconds: number, seed: number): Sound {
  const next = createNoise(seed);
  return silence(seconds).map(() => next());
}

/** Shapes a sound with a quick attack and an exponential fall. */
export function decay(sound: Sound, attackSeconds: number, halfLifeSeconds: number): Sound {
  return sound.map((value, i) => {
    const t = i / SAMPLE_RATE;
    const rise = attackSeconds > 0 ? Math.min(1, t / attackSeconds) : 1;
    return value * rise * 0.5 ** (t / halfLifeSeconds);
  });
}

/** Fades both ends, so that a sound never starts or stops with a click. */
export function clean(sound: Sound, seconds = 0.005): Sound {
  const edge = Math.min(Math.round(seconds * SAMPLE_RATE), Math.floor(sound.length / 2));
  return sound.map((value, i) => {
    const fromEnd = sound.length - 1 - i;
    return value * Math.min(1, i / edge, fromEnd / edge);
  });
}

/** A tone whose pitch follows a curve, built from harmonics with these strengths. */
export function tone(
  seconds: number,
  hz: number | ((t: number) => number),
  harmonics: readonly number[] = [1],
): Sound {
  const pitch = typeof hz === 'function' ? hz : () => hz;
  let phase = 0;
  return silence(seconds).map((_, i) => {
    phase += (2 * Math.PI * pitch(i / SAMPLE_RATE)) / SAMPLE_RATE;
    let sum = 0;
    harmonics.forEach((strength, h) => {
      sum += strength * Math.sin(phase * (h + 1));
    });
    return sum;
  });
}

export function add(...sounds: readonly Sound[]): Sound {
  const out = new Float32Array(Math.max(...sounds.map((sound) => sound.length)));
  for (const sound of sounds) mix(out, sound, 0);
  return out;
}

export const scaled = (sound: Sound, gain: number): Sound => sound.map((value) => value * gain);

export function normalize(sound: Sound, peak: number): Sound {
  const highest = sound.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  return highest > 0 ? scaled(sound, peak / highest) : sound;
}

/** Turns noise-like material into a loop: its tail fades into its head. */
export function closeLoop(sound: Sound, overlapSeconds: number): Sound {
  const overlap = Math.round(overlapSeconds * SAMPLE_RATE);
  const out = sound.slice(0, sound.length - overlap);
  for (let i = 0; i < overlap; i++) {
    const k = i / overlap;
    const fade = Math.sqrt(k);
    const tail = Math.sqrt(1 - k);
    out[i] = sound[i]! * fade + sound[sound.length - overlap + i]! * tail;
  }
  return out;
}

/** Makes the last samples meet the first one, so that a loop never clicks. */
export function closeSeam(sound: Sound, span = 256): Sound {
  const jump = sound[0]! - sound.at(-1)!;
  return sound.map((value, i) => {
    const fromEnd = sound.length - 1 - i;
    return fromEnd < span ? value + jump * (1 - fromEnd / span) : value;
  });
}

const WAV_HEADER_BYTES = 44;
const BYTES_PER_SAMPLE = 2;
const FULL_SCALE = 32767;

/** Mono, 16 bits. Every browser decodes it, and it loops with no gap, unlike MP3. */
export function toWav(sound: Sound): Buffer {
  const data = sound.length * BYTES_PER_SAMPLE;
  const out = Buffer.alloc(WAV_HEADER_BYTES + data);
  out.write('RIFF', 0, 'latin1');
  out.writeUInt32LE(WAV_HEADER_BYTES - 8 + data, 4);
  out.write('WAVEfmt ', 8, 'latin1');
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(SAMPLE_RATE, 24);
  out.writeUInt32LE(SAMPLE_RATE * BYTES_PER_SAMPLE, 28);
  out.writeUInt16LE(BYTES_PER_SAMPLE, 32);
  out.writeUInt16LE(BYTES_PER_SAMPLE * 8, 34);
  out.write('data', 36, 'latin1');
  out.writeUInt32LE(data, 40);
  sound.forEach((value, i) => {
    const sample = Math.max(-1, Math.min(1, value));
    out.writeInt16LE(Math.round(sample * FULL_SCALE), WAV_HEADER_BYTES + i * BYTES_PER_SAMPLE);
  });
  return out;
}

import type { CueId, LoopId } from '../../src/content/audio';
import {
  add,
  clean,
  closeLoop,
  closeSeam,
  decay,
  highPass,
  lowPass,
  mix,
  noise,
  normalize,
  scaled,
  silence,
  tone,
  SAMPLE_RATE,
  type Sound,
} from './dsp';

const PEAK = 0.85;
const LOOP_SECONDS = 3;
const LOOP_OVERLAP = 0.4;
const LOOP_LEVEL = 0.7;

const burst = (seconds: number, seed: number, cutoff: number, half: number): Sound =>
  decay(lowPass(noise(seconds, seed), cutoff), 0.001, half);

const chime = (notesHz: readonly number[], gap: number, ring: number): Sound => {
  const out = silence(gap * notesHz.length + ring * 4);
  notesHz.forEach((hz, i) => {
    mix(out, decay(tone(ring * 4, hz, [1, 0.3, 0.1]), 0.002, ring), i * gap);
  });
  return out;
};

const beep = (hz: number, seconds: number): Sound => clean(tone(seconds, hz, [1, 0.2]), 0.008);

const CUES: Record<CueId, () => Sound> = {
  // Region II, spec 18.11. A Xaugork weapon charging: a rising, wavering whine.
  alien_charge: () =>
    clean(
      scaled(
        tone(1.2, (t) => 300 + 500 * t + 30 * Math.sin(t * 60), [1, 0.4, 0.2]),
        0.5,
      ),
      0.05,
    ),
  // The shot: a hard, falling zap.
  alien_shot: () =>
    add(
      scaled(
        decay(
          tone(0.4, (t) => 1400 - 2600 * t, [1, 0.5, 0.3]),
          0.001,
          0.08,
        ),
        0.8,
      ),
      scaled(burst(0.4, 51, 5000, 0.04), 0.4),
    ),
  // An alien falls apart: a crackle and a low thump.
  alien_destroyed: () =>
    add(
      scaled(burst(1, 52, 3000, 0.18), 0.8),
      scaled(
        decay(
          tone(1, (t) => 90 - 40 * t),
          0.002,
          0.2,
        ),
        0.7,
      ),
    ),
  // A relic: a strange, glassy chord, unlike the mineral's chime.
  relic: () => chime([392, 554, 740, 1047], 0.09, 0.35),
  // A storm about to strike: a crackling fizz under two urgent beeps.
  lightning_warning: () => {
    const out = silence(0.9);
    mix(out, scaled(decay(highPass(noise(0.9, 53), 3500), 0.01, 0.25), 0.4), 0);
    mix(out, beep(1320, 0.09), 0.05);
    mix(out, beep(1320, 0.09), 0.35);
    return out;
  },
  // The bolt lands: a snap, then a long low roll.
  thunder: () =>
    add(
      scaled(decay(highPass(noise(2.2, 54), 2500), 0.001, 0.03), 0.9),
      decay(
        lowPass(noise(2.2, 55), (t) => 900 * 0.5 ** (t / 0.4) + 70),
        0.004,
        0.5,
      ),
      scaled(
        decay(
          tone(2, (t) => 48 + 60 * 0.5 ** (t / 0.2)),
          0.004,
          0.45,
        ),
        0.7,
      ),
    ),
  // The engines misfire: a stalling sputter that winds down.
  engine_fault: () =>
    clean(
      lowPass(
        noise(1, 56).map((value, i) => {
          const t = i / SAMPLE_RATE;
          return value * (0.4 + 0.6 * Math.abs(Math.sin(t * 34))) * 0.5 ** (t / 0.4);
        }),
        (t) => 1400 - 900 * Math.min(1, t),
      ),
      0.02,
    ),
  // A meteor lands: a whistle cut short by a deep thud.
  meteor_impact: () => {
    const out = silence(1.4);
    mix(
      out,
      scaled(
        decay(
          tone(0.35, (t) => 2200 - 3200 * t, [1, 0.3]),
          0.01,
          0.12,
        ),
        0.3,
      ),
      0,
    );
    mix(out, burst(1, 57, 1600, 0.16), 0.3);
    mix(
      out,
      scaled(
        decay(
          tone(1, (t) => 42 + 90 * 0.5 ** (t / 0.06)),
          0.001,
          0.3,
        ),
        0.9,
      ),
      0.3,
    );
    return out;
  },
  // A radio opening a channel: static and three beeps.
  transmission: () => {
    const out = scaled(highPass(noise(1.2, 41), 1800), 0.12);
    for (const at of [0.1, 0.28, 0.46]) mix(out, scaled(beep(1250, 0.1), 0.7), at);
    return clean(out, 0.03);
  },
  // A hostile channel forcing its way in: harsh static and a falling, buzzing growl.
  hostile_transmission: () => {
    const out = scaled(
      lowPass(
        noise(1.6, 58).map(
          (value, i) => value * (0.5 + 0.5 * Math.sign(Math.sin((i / SAMPLE_RATE) * 60))),
        ),
        2600,
      ),
      0.3,
    );
    mix(
      out,
      scaled(
        decay(
          tone(1.4, (t) => 180 - 90 * t, [1, 0.8, 0.6, 0.5]),
          0.02,
          0.5,
        ),
        0.7,
      ),
      0.1,
    );
    return clean(out, 0.03);
  },
  // The Warlord descends: a huge falling drone under a hostile chord.
  warlord_arrival: () => {
    const out = scaled(
      decay(
        tone(3, (t) => 110 - 50 * Math.min(1, t / 2), [1, 0.8, 0.6, 0.4, 0.3]),
        0.3,
        1.6,
      ),
      0.8,
    );
    mix(out, scaled(lowPass(noise(3, 59), 900), 0.2), 0);
    return clean(out, 0.05);
  },
  // Its shield breaks: a glassy crack and a falling shimmer.
  shield_down: () => {
    const out = scaled(highPass(noise(0.25, 61), 3000), 0.5);
    mix(
      out,
      scaled(
        decay(
          tone(1.2, (t) => 1800 - 1200 * t, [1, 0.5, 0.3]),
          0.005,
          0.45,
        ),
        0.5,
      ),
      0.02,
    );
    return clean(out, 0.02);
  },
  // The Warlord falls: a long, deep explosion that rolls away.
  warlord_destroyed: () => {
    const out = silence(3.5);
    mix(out, burst(3, 62, 900, 0.9), 0);
    mix(
      out,
      scaled(
        decay(
          tone(3, (t) => 38 + 70 * 0.5 ** (t / 0.2)),
          0.001,
          1.2,
        ),
        1,
      ),
      0,
    );
    return clean(out, 0.05);
  },
  // The final ending, spec 8.2. A firework far over the city: a soft thump, then a crackle.
  firework: () => {
    const crackle = highPass(noise(1.8, 77), 3200).map((value, i) => {
      const grain = Math.sin(i * 12.9898) * 43758.5453;
      return value * (grain - Math.floor(grain) > 0.96 ? 1 : 0.08);
    });
    return clean(
      add(scaled(burst(1.8, 76, 420, 0.14), 0.8), scaled(decay(crackle, 0.18, 0.35), 0.35)),
      0.05,
    );
  },
  // Deep, and rising into the mouth of the wormhole.
  wormhole: () =>
    add(
      clean(
        tone(7, (t) => 45 + 18 * t, [1, 0.5, 0.25]),
        1,
      ),
      scaled(clean(lowPass(noise(7, 42), 1100), 1.5), 0.55),
    ),
  // Metal: noise with two clanging tones.
  crash: () =>
    add(
      burst(0.8, 11, 3500, 0.12),
      scaled(decay(tone(0.8, 310, [1, 0.6, 0.4]), 0.001, 0.14), 0.5),
      scaled(decay(tone(0.8, 467, [1, 0.5]), 0.001, 0.09), 0.4),
    ),
  deflect: () =>
    add(
      scaled(
        decay(
          tone(0.6, (t) => 900 - 1100 * t, [1, 0.3]),
          0.002,
          0.14,
        ),
        0.8,
      ),
      scaled(decay(highPass(noise(0.4, 12), 2500), 0.002, 0.05), 0.3),
    ),
  explosion: () =>
    add(
      decay(
        lowPass(noise(2.4, 13), (t) => 2400 * 0.5 ** (t / 0.3) + 120),
        0.002,
        0.55,
      ),
      scaled(
        decay(
          tone(2, (t) => 35 + 80 * 0.5 ** (t / 0.12)),
          0.002,
          0.4,
        ),
        0.9,
      ),
    ),
  land_soft: () =>
    add(
      scaled(
        decay(
          tone(0.4, (t) => 70 + 80 * 0.5 ** (t / 0.03)),
          0.002,
          0.06,
        ),
        0.9,
      ),
      scaled(decay(tone(0.4, 420, [1, 0.5]), 0.04, 0.05), 0.12),
    ),
  land_hard: () =>
    add(
      decay(
        tone(0.9, (t) => 50 + 120 * 0.5 ** (t / 0.03)),
        0.001,
        0.14,
      ),
      scaled(burst(0.9, 14, 2200, 0.1), 0.6),
      scaled(decay(tone(0.9, 230, [1, 0.7, 0.5]), 0.01, 0.2), 0.3),
    ),
  lake_bed: () => lowPass(add(burst(0.7, 15, 900, 0.1), scaled(tone(0.7, 60), 0.3)), 400),
  ignition: () =>
    clean(
      lowPass(
        noise(0.8, 16).map((value, i) => {
          const t = i / SAMPLE_RATE;
          return value * Math.min(1, t / 0.05) * 0.5 ** (t / 0.25);
        }),
        (t) => 600 + 2200 * Math.min(1, t * 6),
      ),
    ),
  splash: () =>
    add(
      decay(highPass(noise(0.7, 17), 1200), 0.01, 0.12),
      ...[0.15, 0.28, 0.4, 0.55].map((at, i) => {
        const bubble = silence(0.8);
        mix(
          bubble,
          decay(
            tone(0.2, (t) => 300 + 90 * i + 900 * t),
            0.004,
            0.03,
          ),
          at,
          0.35,
        );
        return bubble;
      }),
    ),
  surface: () =>
    add(
      scaled(decay(highPass(noise(0.6, 18), 1800), 0.04, 0.1), 0.9),
      scaled(burst(0.6, 19, 700, 0.09), 0.5),
    ),
  collect: () => chime([660, 880, 1320], 0.07, 0.12),
  item: () => chime([523, 659, 784, 1047, 1319], 0.1, 0.22),
  expose: () =>
    add(burst(0.3, 20, 5000, 0.015), scaled(decay(tone(1, 1760, [1, 0, 0.3]), 0.002, 0.2), 0.45)),
  radar: () => decay(tone(0.9, 1050, [1, 0.1]), 0.003, 0.13),
  warning: () => {
    const out = silence(0.4);
    mix(out, beep(880, 0.11), 0);
    mix(out, beep(880, 0.11), 0.18);
    return out;
  },
  airlock: () => {
    const hiss = decay(highPass(noise(0.9, 21), 2500), 0.05, 0.3);
    const clunk = decay(tone(0.3, 110, [1, 0.7, 0.3]), 0.001, 0.05);
    const out = silence(1.3);
    mix(out, hiss, 0, 0.5);
    mix(out, clunk, 0.85, 1);
    return out;
  },
  bay_door: () => {
    const out = silence(2.4);
    mix(out, clean(lowPass(noise(2, 22), 240), 0.25), 0, 1);
    mix(out, clean(tone(2, 55, [1, 0.5, 0.2]), 0.25), 0, 0.35);
    mix(out, decay(tone(0.4, 90, [1, 0.7, 0.3]), 0.001, 0.06), 1.95, 1);
    return out;
  },
  signal: () => decay(tone(0.5, 880, [1, 0.25]), 0.003, 0.09),
  achievement: () => chime([784, 988, 1175, 1568], 0.09, 0.2),
  ui_click: () => decay(tone(0.08, 1200), 0.001, 0.012),
  ui_back: () =>
    decay(
      tone(0.1, (t) => 800 - 2500 * t),
      0.001,
      0.016,
    ),
};

/** A whole number of cycles, so that a tone meets itself at the end of the loop. */
const cycled = (hz: number, seconds: number) => Math.round(hz * seconds) / seconds;

const LOOPS: Record<LoopId, () => Sound> = {
  thrusters: () =>
    add(
      lowPass(noise(LOOP_SECONDS + LOOP_OVERLAP, 31), 700),
      scaled(lowPass(noise(LOOP_SECONDS + LOOP_OVERLAP, 32), 140), 2.2),
    ),
  boost: () =>
    add(
      lowPass(noise(LOOP_SECONDS + LOOP_OVERLAP, 33), 1900),
      scaled(lowPass(noise(LOOP_SECONDS + LOOP_OVERLAP, 34), 300), 1.6),
    ),
  turbines: () => {
    const seconds = LOOP_SECONDS + LOOP_OVERLAP;
    const whir = tone(seconds, 240, [1, 0.3]).map(
      (value, i) => value * (0.75 + 0.25 * Math.sin((2 * Math.PI * 9 * i) / SAMPLE_RATE)),
    );
    const out = add(scaled(whir, 0.3), scaled(lowPass(noise(seconds, 35), 500), 0.5));
    for (let i = 0; i < 14; i++) {
      mix(
        out,
        decay(
          tone(0.1, (t) => 500 + 40 * i + 1200 * t),
          0.004,
          0.02,
        ),
        (i * seconds) / 14,
        0.12,
      );
    }
    return out;
  },
  laser: () => {
    const seconds = LOOP_SECONDS + LOOP_OVERLAP;
    const buzz = tone(seconds, 220, [1, 0.8, 0.6, 0.45, 0.3, 0.2]).map(
      (value, i) => value * (0.65 + 0.35 * Math.sin((2 * Math.PI * 57 * i) / SAMPLE_RATE)),
    );
    return add(scaled(buzz, 0.3), scaled(highPass(noise(seconds, 36), 3000), 0.3));
  },
  wind: () => {
    const seconds = LOOP_SECONDS + LOOP_OVERLAP;
    return lowPass(
      highPass(noise(seconds, 37), 200),
      (t) => 700 + 350 * Math.sin((2 * Math.PI * t) / seconds),
    );
  },
  underwater: () => {
    const seconds = LOOP_SECONDS + LOOP_OVERLAP;
    return add(
      scaled(lowPass(noise(seconds, 38), 180), 2),
      scaled(tone(seconds, cycled(58, seconds)), 0.25),
    );
  },
};

export const renderCue = (id: CueId): Sound => normalize(clean(CUES[id]()), PEAK);

export const renderLoop = (id: LoopId): Sound =>
  closeSeam(normalize(closeLoop(LOOPS[id](), LOOP_OVERLAP), PEAK * LOOP_LEVEL), 128);

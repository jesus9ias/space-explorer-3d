import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { trackUrl } from '../../src/content/audio';
import { createNoise, SAMPLE_RATE, toWav } from '../audio/dsp';
import { encodeFlac, readWav } from '../audio/flac';
import { crc16, crc8, decodeFlac } from './flac-decoder';

const PUBLIC = resolve(import.meta.dirname, '../../public');
const MAX = 32767;
const MIN = -32768;

const pcmMd5 = (samples: Int16Array) => {
  const bytes = Buffer.alloc(samples.length * 2);
  samples.forEach((value, i) => bytes.writeInt16LE(value, i * 2));
  return createHash('md5').update(bytes).digest();
};

function noise(length: number, seed: number, amplitude = 1): Int16Array {
  const next = createNoise(seed);
  return Int16Array.from({ length }, () =>
    Math.max(MIN, Math.min(MAX, Math.round(next() * amplitude * MAX))),
  );
}

const cases: Record<string, Int16Array> = {
  silence: new Int16Array(5000),
  'full-scale square': Int16Array.from({ length: 10_000 }, (_, i) =>
    Math.floor(i / 50) % 2 ? MIN : MAX,
  ),
  'alternating extremes': Int16Array.from({ length: 4096 }, (_, i) => (i % 2 ? MIN : MAX)),
  'full-range noise': noise(9000, 7),
  'quiet noise': noise(9000, 8, 0.01),
  sine: Int16Array.from({ length: 20_000 }, (_, i) =>
    Math.round(Math.sin((i * 2 * Math.PI * 440) / SAMPLE_RATE) * 20_000),
  ),
  ramp: Int16Array.from({ length: 70_000 }, (_, i) => (i % 65_536) - 32_768),
  'one sample': Int16Array.from([-1234]),
};
for (const length of [2, 3, 4, 5, 15, 16, 17, 4095, 4096, 4097, 8192 + 333]) {
  cases[`${length} samples of noise`] = noise(length, length);
}

describe('T-FLAC: the encoder', () => {
  it.each(Object.entries(cases))('returns every sample of %s unchanged', (_, samples) => {
    const decoded = decodeFlac(encodeFlac(samples, SAMPLE_RATE));
    expect(decoded.sampleRate).toBe(SAMPLE_RATE);
    expect(decoded.totalSamples).toBe(samples.length);
    expect(decoded.md5.equals(pcmMd5(samples))).toBe(true);
    expect(Array.from(decoded.samples)).toEqual(Array.from(samples));
  });

  it('starts with the marker and a single STREAMINFO block', () => {
    const bytes = encodeFlac(cases.sine!, SAMPLE_RATE);
    expect(bytes.subarray(0, 4).toString('latin1')).toBe('fLaC');
    // Last-block flag set, type 0 (STREAMINFO), 34 bytes long.
    expect(Array.from(bytes.subarray(4, 8))).toEqual([0x80, 0, 0, 34]);
  });

  it('writes the same bytes for the same samples', () => {
    const samples = cases['full-range noise']!;
    expect(encodeFlac(samples, SAMPLE_RATE).equals(encodeFlac(samples, SAMPLE_RATE))).toBe(true);
  });

  it('checks its CRCs against the values of the FLAC format', () => {
    // The check values of CRC-8/SMBUS and CRC-16/UMTS, which FLAC uses, for "123456789".
    const check = Buffer.from('123456789', 'latin1');
    expect(crc8(check)).toBe(0xf4);
    expect(crc16(check)).toBe(0xfee8);
  });

  it('encodes a generated track losslessly, in less space than its WAV', () => {
    const wav = readFileSync(resolve(PUBLIC, trackUrl('menu').slice(1)));
    const { sampleRate, samples } = readWav(wav);
    const flac = encodeFlac(samples, sampleRate);
    expect(flac.length).toBeLessThan(wav.length);
    expect(decodeFlac(flac).samples).toEqual(samples);
  });
});

describe('T-FLAC: reading a WAV', () => {
  it('reads back what the generator writes', () => {
    const sound = Float32Array.from({ length: 300 }, (_, i) => Math.sin(i / 10) * 0.9);
    const { sampleRate, samples } = readWav(toWav(sound));
    expect(sampleRate).toBe(SAMPLE_RATE);
    expect(Array.from(samples)).toEqual(Array.from(sound, (value) => Math.round(value * MAX)));
  });

  it('refuses a file that is not a 16-bit mono WAV', () => {
    expect(() =>
      readWav(Buffer.from('not a wav file at all, but long enough to have a header')),
    ).toThrow();
  });
});

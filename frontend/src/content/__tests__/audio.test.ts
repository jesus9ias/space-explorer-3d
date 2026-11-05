import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CUE_IDS,
  cueUrl,
  LOOP_IDS,
  loopUrl,
  STING_IDS,
  stingUrl,
  TRACK_IDS,
  trackUrl,
} from '../audio';

const PUBLIC = resolve(__dirname, '../../../public');
const AUDIO = resolve(PUBLIC, 'audio');

const allUrls = [
  ...TRACK_IDS.map(trackUrl),
  ...STING_IDS.map(stingUrl),
  ...CUE_IDS.map(cueUrl),
  ...LOOP_IDS.map(loopUrl),
];

const WAV_HEADER_BYTES = 44;
const FULL_SCALE = 32768;

function samplesOf(url: string): number[] {
  const bytes = readFileSync(resolve(PUBLIC, url.slice(1)));
  const samples: number[] = [];
  for (let at = WAV_HEADER_BYTES; at + 1 < bytes.length; at += 2) {
    samples.push(bytes.readInt16LE(at) / FULL_SCALE);
  }
  return samples;
}

function filesUnder(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = resolve(directory, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

describe('T-AUD: audio files', () => {
  it.each(allUrls)('%s exists and is a WAV file', (url) => {
    const path = resolve(PUBLIC, url.slice(1));
    expect(existsSync(path)).toBe(true);
    const bytes = readFileSync(path);
    expect(bytes.subarray(0, 4).toString('latin1')).toBe('RIFF');
    expect(bytes.subarray(8, 12).toString('latin1')).toBe('WAVE');
  });

  it.each(allUrls)('%s has sound and does not clip', (url) => {
    const samples = samplesOf(url);
    const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    expect(peak).toBeGreaterThan(0.1);
    expect(peak).toBeLessThan(1);
  });

  it.each([...TRACK_IDS.map(trackUrl), ...LOOP_IDS.map(loopUrl)])(
    '%s closes its loop without a jump',
    (url) => {
      const samples = samplesOf(url);
      const seam = Math.abs(samples.at(-1)! - samples[0]!);
      expect(seam).toBeLessThan(0.1);
    },
  );

  it('has every audio file listed in CREDITS.md', () => {
    const credits = readFileSync(resolve(AUDIO, 'CREDITS.md'), 'utf8');
    const files = filesUnder(AUDIO)
      .filter((path) => !path.endsWith('CREDITS.md'))
      .map((path) => path.slice(AUDIO.length + 1).replaceAll('\\', '/'));
    expect(files.length).toBeGreaterThan(allUrls.length);
    for (const file of files) expect(credits, file).toContain(file);
  });
});

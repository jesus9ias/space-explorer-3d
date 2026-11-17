import { expect, test } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SOURCE_URLS } from '../tools/audio/built-audio';
import { readWav } from '../tools/audio/flac';

// The build that `npm run test:ui` has just made, served as it would be in production (D-67).
const PRODUCTION_URL = 'http://localhost:4174';
const DIST = resolve(import.meta.dirname, '../dist');
const PUBLIC = resolve(import.meta.dirname, '../public');
const BUILT = resolve(DIST, 'assets/audio');
const SAMPLE_RATE = 22050;
const DECODE_TIMEOUT = 120_000;

/** The same fingerprint as the page computes: length and a checksum of the 16-bit samples. */
function fingerprint(samples: ArrayLike<number>): string {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum = (sum * 31 + samples[i]! + 32768) % 1_000_000_007;
  return `${samples.length}:${sum}`;
}

const builtFiles = () =>
  readdirSync(BUILT, { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.flac'))
    .map((path) => path.replaceAll('\\', '/'));

test('the build ships the music and effects as FLAC, and none of their WAV files', () => {
  expect(existsSync(resolve(DIST, 'audio/music'))).toBe(false);
  expect(existsSync(resolve(DIST, 'audio/sfx'))).toBe(false);
  expect(existsSync(resolve(DIST, 'audio/intro.mp3'))).toBe(true);
  expect(builtFiles()).toHaveLength(SOURCE_URLS.length);
});

test('a browser decodes each built file to the samples of its WAV', async ({ page }) => {
  test.setTimeout(DECODE_TIMEOUT);
  await page.goto(PRODUCTION_URL);
  const files = builtFiles();
  const decoded = await page.evaluate(
    async ({ paths, rate }) => {
      const context = new OfflineAudioContext(1, 1, rate);
      const result: Record<string, string> = {};
      for (const path of paths) {
        const response = await fetch(`/assets/audio/${path}`);
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        const data = buffer.getChannelData(0);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          // Chrome scales negative samples by 1/32768 and positive ones by 1/32767.
          const value = data[i]!;
          const sample = Math.round(value < 0 ? value * 32768 : value * 32767);
          sum = (sum * 31 + sample + 32768) % 1_000_000_007;
        }
        result[path] = `${buffer.sampleRate}:${data.length}:${sum}`;
      }
      return result;
    },
    { paths: files, rate: SAMPLE_RATE },
  );
  for (const url of SOURCE_URLS) {
    const name = url.replace('/audio/', '').replace(/\.wav$/, '');
    const path = files.find((file) => file.startsWith(`${name}-`));
    expect(path, url).toBeDefined();
    const source = readWav(readFileSync(resolve(PUBLIC, url.slice(1))));
    expect(decoded[path!], url).toBe(`${source.sampleRate}:${fingerprint(source.samples)}`);
  }
});

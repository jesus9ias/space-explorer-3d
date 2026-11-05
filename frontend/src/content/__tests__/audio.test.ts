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

  it('has every audio file listed in CREDITS.md', () => {
    const credits = readFileSync(resolve(AUDIO, 'CREDITS.md'), 'utf8');
    const files = filesUnder(AUDIO)
      .filter((path) => !path.endsWith('CREDITS.md'))
      .map((path) => path.slice(AUDIO.length + 1).replaceAll('\\', '/'));
    expect(files.length).toBeGreaterThan(allUrls.length);
    for (const file of files) expect(credits, file).toContain(file);
  });
});

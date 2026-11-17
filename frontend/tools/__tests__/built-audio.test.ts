import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CUE_IDS,
  cueUrl,
  ENDING_TRACK_IDS,
  LOOP_IDS,
  loopUrl,
  STING_IDS,
  stingUrl,
  TRACK_IDS,
  trackUrl,
} from '../../src/content/audio';
import {
  BUILT_AUDIO_DIRECTORIES,
  buildAudio,
  servedFileName,
  SOURCE_URLS,
} from '../audio/built-audio';
import { readWav } from '../audio/flac';
import { decodeFlac } from './flac-decoder';

const PUBLIC = resolve(import.meta.dirname, '../../public');
const ENCODE_TIMEOUT = 180_000;

const catalog = [
  ...TRACK_IDS.map(trackUrl),
  ...ENDING_TRACK_IDS.map(trackUrl),
  ...STING_IDS.map(stingUrl),
  ...CUE_IDS.map(cueUrl),
  ...LOOP_IDS.map(loopUrl),
];

describe('T-FLAC: the built audio', () => {
  it('builds every file of the catalog, and only those', () => {
    expect([...SOURCE_URLS].sort()).toEqual([...catalog].sort());
  });

  it('leaves the intro out, which keeps its own name', () => {
    expect(SOURCE_URLS.some((url) => url.includes('intro'))).toBe(false);
  });

  it('drops the directories whose every file it builds', () => {
    expect([...BUILT_AUDIO_DIRECTORIES].sort()).toEqual(['audio/music', 'audio/sfx']);
  });

  it('names a file after its content, under assets/audio', () => {
    const bytes = Buffer.from('some sound');
    const name = servedFileName('/audio/music/menu.wav', bytes);
    expect(name).toMatch(/^assets\/audio\/music\/menu-[0-9a-f]{8}\.flac$/);
    expect(servedFileName('/audio/music/menu.wav', Buffer.from('some sound'))).toBe(name);
    expect(servedFileName('/audio/music/menu.wav', Buffer.from('another sound'))).not.toBe(name);
    expect(servedFileName('/audio/sfx/loop_wind.wav', bytes)).toMatch(
      /^assets\/audio\/sfx\/loop_wind-[0-9a-f]{8}\.flac$/,
    );
  });

  it(
    'encodes each file to the samples of its WAV',
    () => {
      const built = buildAudio(PUBLIC);
      expect(built.map((file) => file.url).sort()).toEqual([...catalog].sort());
      let wavBytes = 0;
      let flacBytes = 0;
      for (const file of built) {
        const wav = readFileSync(resolve(PUBLIC, file.url.slice(1)));
        const source = readWav(wav);
        const decoded = decodeFlac(file.bytes);
        expect(decoded.sampleRate, file.url).toBe(source.sampleRate);
        expect(decoded.samples.length, file.url).toBe(source.samples.length);
        expect(
          Buffer.from(decoded.samples.buffer).equals(Buffer.from(source.samples.buffer)),
          file.url,
        ).toBe(true);
        expect(file.fileName, file.url).toBe(servedFileName(file.url, file.bytes));
        expect(basename(file.fileName).startsWith(basename(file.url, '.wav') + '-')).toBe(true);
        wavBytes += wav.length;
        flacBytes += file.bytes.length;
      }
      // FLAC pays only when it saves a good part of the download.
      expect(flacBytes).toBeLessThan(wavBytes * 0.8);
    },
    ENCODE_TIMEOUT,
  );
});

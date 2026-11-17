import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
import { encodeFlac, readWav } from './flac';

/** The generated WAV files that the build ships as FLAC (D-67). The intro keeps its own file. */
export const SOURCE_URLS: readonly string[] = [
  ...TRACK_IDS.map(trackUrl),
  ...ENDING_TRACK_IDS.map(trackUrl),
  ...STING_IDS.map(stingUrl),
  ...CUE_IDS.map(cueUrl),
  ...LOOP_IDS.map(loopUrl),
];

/** The folders of `public/` that hold only those files, and so stay out of `dist`. */
export const BUILT_AUDIO_DIRECTORIES: readonly string[] = [
  ...new Set(SOURCE_URLS.map((url) => url.slice(1, url.lastIndexOf('/')))),
];

const HASH_LENGTH = 8;

/** Where the build puts a sound: under `assets/`, named after its content (D-34). */
export function servedFileName(url: string, bytes: Uint8Array): string {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, HASH_LENGTH);
  return `assets/${url.slice(1).replace(/\.wav$/, '')}-${hash}.flac`;
}

export interface BuiltSound {
  url: string;
  fileName: string;
  bytes: Buffer;
}

export function buildAudio(publicDir: string): BuiltSound[] {
  return SOURCE_URLS.map((url) => {
    const { sampleRate, samples } = readWav(readFileSync(resolve(publicDir, url.slice(1))));
    const bytes = encodeFlac(samples, sampleRate);
    return { url, fileName: servedFileName(url, bytes), bytes };
  });
}

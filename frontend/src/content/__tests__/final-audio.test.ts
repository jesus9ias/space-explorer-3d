import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENDING_TRACK_IDS, TRACK_IDS, trackUrl } from '../audio';

const PUBLIC = resolve(__dirname, '../../../public');

describe('T-AUD: the tracks of the endings (spec 8.2)', () => {
  it('has homecoming apart from the level tracks, after all of them', () => {
    expect(ENDING_TRACK_IDS).toEqual(['homecoming']);
    expect(TRACK_IDS).not.toContain('homecoming');
  });

  it.each(ENDING_TRACK_IDS.map(trackUrl))('%s exists and is a WAV file', (url) => {
    const path = resolve(PUBLIC, url.slice(1));
    expect(existsSync(path)).toBe(true);
    expect(readFileSync(path).subarray(8, 12).toString('latin1')).toBe('WAVE');
  });
});

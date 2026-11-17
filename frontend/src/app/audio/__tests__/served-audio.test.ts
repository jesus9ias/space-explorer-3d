import { describe, expect, it } from 'vitest';
import { servedUrl } from '../served-audio';

describe('T-FLAC: the served name of a sound', () => {
  const files = { '/audio/music/menu.wav': '/assets/audio/music/menu-0123abcd.flac' };

  it('is the one the build gave it', () => {
    expect(servedUrl(files, '/audio/music/menu.wav')).toBe(
      '/assets/audio/music/menu-0123abcd.flac',
    );
  });

  it('is its own URL when the build gave it none, as on the development server', () => {
    expect(servedUrl(files, '/audio/sfx/collect.wav')).toBe('/audio/sfx/collect.wav');
    expect(servedUrl({}, '/audio/music/menu.wav')).toBe('/audio/music/menu.wav');
  });
});

import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { BUILT_AUDIO_DIRECTORIES, buildAudio } from './built-audio';

export const SERVED_AUDIO_MODULE = 'virtual:served-audio';
const RESOLVED_ID = `\0${SERVED_AUDIO_MODULE}`;

/**
 * Ships the generated music and effects as FLAC files named after their content, and leaves
 * their WAV files out of the build (D-67). `virtual:served-audio` maps each source URL to the
 * file the build wrote. On the development server it is empty, and the WAV files serve as they are.
 */
export function servedAudio(): Plugin {
  let building = false;
  let base = '/';
  let publicDir = '';
  let outDir = '';
  return {
    name: 'served-audio',
    configResolved(config) {
      building = config.command === 'build';
      base = config.base;
      publicDir = config.publicDir;
      outDir = resolve(config.root, config.build.outDir);
    },
    resolveId(id) {
      return id === SERVED_AUDIO_MODULE ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      const files: Record<string, string> = {};
      if (building) {
        for (const sound of buildAudio(publicDir)) {
          this.emitFile({ type: 'asset', fileName: sound.fileName, source: sound.bytes });
          files[sound.url] = base + sound.fileName;
        }
      }
      return `export default ${JSON.stringify(files)};`;
    },
    closeBundle() {
      if (!building) return;
      for (const directory of BUILT_AUDIO_DIRECTORIES) {
        rmSync(resolve(outDir, directory), { recursive: true, force: true });
      }
    },
  };
}

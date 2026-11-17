import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { servedAudio } from './tools/audio/vite-plugin';

export default defineConfig(({ mode }) => ({
  // The generated music and effects ship as FLAC files named after their content (D-67).
  plugins: [react(), servedAudio()],
  // Browser tests keep their own cache, so that they never fight a dev server over it.
  cacheDir: mode === 'e2e' ? 'node_modules/.vite-e2e' : 'node_modules/.vite',
  // Browser tests transform the app before the first page asks for it, the lazy mission included,
  // so that the first test to open a mission does not wait on a cold server.
  ...(mode === 'e2e' && {
    server: { warmup: { clientFiles: ['./index.html', './src/app/screens/MissionScreen.tsx'] } },
  }),
  // Known ahead, so that a cold server does not stop to reload pages when it finds them.
  optimizeDeps: {
    include: [
      'i18next',
      'react',
      'react-dom/client',
      'react-i18next',
      'react/jsx-dev-runtime',
      'simplex-noise',
      'three',
      'three/addons/utils/BufferGeometryUtils.js',
      'zod',
    ],
  },
}));

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { servedAudio } from './tools/audio/vite-plugin';

export default defineConfig({
  plugins: [react(), servedAudio()],
  test: {
    environment: 'jsdom',
    // ESLint's first load is slow when many test files run in parallel.
    testTimeout: 30000,
    include: ['src/**/*.test.{ts,tsx}', 'tools/**/*.test.ts', 'features/support/**/*.test.ts'],
    setupFiles: ['features/support/vitest-setup.ts'],
  },
});

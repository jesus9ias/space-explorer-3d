import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';
import manifest from './features/active-scenarios.json' with { type: 'json' };
import { buildTagExpression } from './features/support/active-scenarios';

const PORT = 4173;
const PREVIEW_PORT = 4174;

const scenariosDir = defineBddConfig({
  features: 'features/**/*.feature',
  steps: 'features/steps/ui/**/*.ts',
  tags: buildTagExpression('ui', manifest),
});

export default defineConfig({
  forbidOnly: true,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    { name: 'scenarios', testDir: scenariosDir, use: devices['Desktop Chrome'] },
    {
      name: 'smoke',
      testDir: 'e2e',
      // After the scenarios: software rendering takes the CPU they need to load their pages.
      dependencies: ['scenarios'],
      // One at a time, for the same reason: each software renderer uses every core, and side by
      // side they froze each other's pages for over 30 s.
      workers: 1,
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
      },
    },
  ],
  // A development build, whose debug API lets the tests set up and read a mission (spec 3.6).
  webServer: [
    {
      command: `npx vite --port ${PORT} --strictPort --mode e2e`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: true,
    },
    // SET-05 tests the production build itself, which `npm run test:ui` has just made.
    {
      command: `npx vite preview --port ${PREVIEW_PORT} --strictPort`,
      url: `http://localhost:${PREVIEW_PORT}`,
      reuseExistingServer: true,
    },
  ],
});

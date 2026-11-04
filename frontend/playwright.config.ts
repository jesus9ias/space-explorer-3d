import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';
import manifest from './features/active-scenarios.json' with { type: 'json' };
import { buildTagExpression } from './features/support/active-scenarios';

const PORT = 4173;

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
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
      },
    },
  ],
  // A development build, whose debug API lets the tests set up and read a mission (spec 3.6).
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
  },
});

import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';
import manifest from './features/active-scenarios.json' with { type: 'json' };
import { buildTagExpression } from './features/support/active-scenarios';

const PORT = 4173;

const testDir = defineBddConfig({
  features: 'features/**/*.feature',
  steps: 'features/steps/ui/**/*.ts',
  tags: buildTagExpression('ui', manifest),
});

export default defineConfig({
  testDir,
  forbidOnly: true,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
  webServer: {
    command: 'npm run preview',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
  },
});

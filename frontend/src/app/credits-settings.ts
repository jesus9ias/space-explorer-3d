import type { CreditsSettings } from '../content/credits';

/** The build variables of the credits, set in `frontend/.env` (spec 8.1, D-15). */
export const CREDITS_VARIABLES = {
  author: 'VITE_CREDITS_AUTHOR',
  site: 'VITE_CREDITS_SITE_URL',
  repo: 'VITE_CREDITS_REPO_URL',
} as const satisfies Record<keyof CreditsSettings, string>;

/** Reads the credits' settings from the build. A missing or blank value is left out. */
export function creditsSettings(env: Readonly<Record<string, unknown>>): CreditsSettings {
  const settings: CreditsSettings = {};
  for (const [key, name] of Object.entries(CREDITS_VARIABLES) as [
    keyof CreditsSettings,
    string,
  ][]) {
    const value = env[name];
    if (typeof value === 'string' && value.trim() !== '') settings[key] = value.trim();
  }
  return settings;
}

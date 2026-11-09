/** The credits of the ending (spec 8.1). Their labels are `credits.<label>` in i18n. */

export type CreditLabel =
  'createdBy' | 'website' | 'sourceCode' | 'madeWith' | 'testedWith' | 'hostedWith' | 'introMusic';

export interface CreditEntry {
  label: CreditLabel;
  value: string;
}

/** What the build's settings give the credits. None of it may live in source (D-15). */
export interface CreditsSettings {
  author?: string;
  site?: string;
  repo?: string;
}

/** The names of the stack do not change with the language. */
export const CREDITS_STACK = {
  madeWith: ['TypeScript', 'React', 'Three.js', 'Vite', 'i18next', 'simplex-noise', 'Zod'],
  testedWith: ['Vitest', 'Testing Library', 'Playwright', 'Cucumber'],
  hostedWith: ['AWS CDK', 'S3', 'CloudFront'],
} as const;

export const INTRO_MUSIC_CREDIT = '"Musical Atmo Sound", Alien_I_Trust / Dimension X (Pixabay)';

const SEPARATOR = ' · ';

/** Every line of the credits, in order, leaving out the settings that are missing. */
export function creditEntries(settings: CreditsSettings): CreditEntry[] {
  const fromSettings: [CreditLabel, string | undefined][] = [
    ['createdBy', settings.author],
    ['website', settings.site],
    ['sourceCode', settings.repo],
  ];
  return [
    ...fromSettings.flatMap(([label, value]) => (value ? [{ label, value }] : [])),
    { label: 'madeWith', value: CREDITS_STACK.madeWith.join(SEPARATOR) },
    { label: 'testedWith', value: CREDITS_STACK.testedWith.join(SEPARATOR) },
    { label: 'hostedWith', value: CREDITS_STACK.hostedWith.join(SEPARATOR) },
    { label: 'introMusic', value: INTRO_MUSIC_CREDIT },
  ];
}

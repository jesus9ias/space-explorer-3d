import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const TESTS = ['**/__tests__/**', '**/*.test.ts', '**/*.test.tsx'];
const REACT = ['react', 'react/**', 'react-dom', 'react-dom/**', 'react-i18next', 'i18next'];
const THREE = ['three', 'three/**'];

const layers = (...names) => names.flatMap((name) => [`**/${name}`, `**/${name}/**`]);

/** Enforces one row of the table in spec section 3.3. */
function layerRule(files, { blocked, typesOnly = [] }) {
  const patterns = [{ group: blocked, message: 'This layer may not import it (spec 3.3).' }];
  if (typesOnly.length > 0) {
    patterns.push({
      group: typesOnly,
      allowTypeImports: true,
      message: 'This layer may import only types from it (spec 3.3).',
    });
  }
  return {
    files,
    ignores: TESTS,
    rules: { '@typescript-eslint/no-restricted-imports': ['error', { patterns }] },
  };
}

// Spec section 3.5, rule 7.
const UNSAFE_SYNTAX = [
  {
    selector: "AssignmentExpression > MemberExpression[property.name='innerHTML']",
    message: 'Do not use innerHTML (spec 3.5).',
  },
  {
    selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
    message: 'Do not use dangerouslySetInnerHTML (spec 3.5).',
  },
];

// Spec section 3.3: the pure layers have no clock and no Math.random.
const pureCode = {
  files: ['src/core/**', 'src/meta/**'],
  ignores: TESTS,
  rules: {
    'no-restricted-properties': [
      'error',
      { object: 'Math', property: 'random', message: 'Use the seeded generator (spec 3.4).' },
      { object: 'Date', property: 'now', message: 'Pure layers have no clock (spec 3.3).' },
      { object: 'performance', property: 'now', message: 'Pure layers have no clock (spec 3.3).' },
    ],
    'no-restricted-syntax': [
      'error',
      ...UNSAFE_SYNTAX,
      {
        selector: "NewExpression[callee.name='Date']",
        message: 'Pure layers have no clock (spec 3.3).',
      },
    ],
  },
};

export default tseslint.config(
  { ignores: ['dist/', 'playwright-report/', 'test-results/', '.features-gen/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-syntax': ['error', ...UNSAFE_SYNTAX],
    },
  },
  pureCode,
  layerRule(['src/core/**'], {
    blocked: [...layers('meta', 'render', 'ui', 'intro', 'app', 'i18n'), ...THREE, ...REACT, 'zod'],
    typesOnly: layers('content'),
  }),
  layerRule(['src/meta/**'], {
    blocked: [...layers('render', 'ui', 'intro', 'app', 'i18n'), ...THREE, ...REACT],
    typesOnly: layers('core'),
  }),
  layerRule(['src/content/**'], {
    blocked: [
      ...layers('core', 'meta', 'render', 'ui', 'intro', 'app', 'i18n'),
      ...THREE,
      ...REACT,
    ],
  }),
  layerRule(['src/render/**'], {
    blocked: [...layers('meta', 'ui', 'intro', 'app', 'i18n'), ...REACT],
  }),
  layerRule(['src/ui/**'], {
    blocked: [...layers('render', 'intro', 'app', 'i18n'), ...THREE],
    typesOnly: layers('core', 'meta'),
  }),
  layerRule(['src/intro/**'], {
    blocked: [...layers('core', 'meta', 'render', 'ui', 'app', 'i18n'), ...THREE],
  }),
  layerRule(['tools/**'], {
    blocked: [...layers('render', 'ui', 'intro', 'app', 'i18n'), ...THREE, ...REACT],
  }),
  prettier,
);

import manifest from './features/active-scenarios.json' with { type: 'json' };
import { buildTagExpression } from './features/support/active-scenarios.ts';

export default {
  paths: ['features/**/*.feature'],
  import: ['features/steps/sim/**/*.ts'],
  tags: buildTagExpression('sim', manifest),
  strict: true,
  format: ['progress'],
};

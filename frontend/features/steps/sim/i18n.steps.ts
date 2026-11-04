import { strict as assert } from 'node:assert';
import { Then } from '@cucumber/cucumber';
import en from '../../../src/i18n/en.json' with { type: 'json' };
import es from '../../../src/i18n/es.json' with { type: 'json' };
import { compareCatalogs } from '../../support/i18n-check';

Then('en.json and es.json have the same keys and no empty values', () => {
  assert.deepEqual(compareCatalogs(en, es), []);
});

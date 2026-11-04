import { strict as assert } from 'node:assert';
import { Then, When } from '@cucumber/cucumber';
import { input } from '../../support/mission-builder';
import type { SimWorld } from './world';

When('{int} second(s) pass', function (this: SimWorld, seconds: number) {
  this.advance(seconds);
});

When('{int} seconds pass with no input', function (this: SimWorld, seconds: number) {
  this.advance(seconds);
});

When('the player holds move right for {int} seconds', function (this: SimWorld, seconds: number) {
  this.advance(seconds, input({ moveX: 1 }));
});

Then('the mission state is {word}', function (this: SimWorld, phase: string) {
  assert.equal(this.state.phase, phase);
});

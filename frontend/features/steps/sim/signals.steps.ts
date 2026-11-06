import { strict as assert } from 'node:assert';
import { Given, Then } from '@cucumber/cucumber';
import { hudView, messageForEvent } from '../../../src/app/viewmodels/hud';
import type { LevelConfig } from '../../../src/content/types';
import type { ItemState, MissionState } from '../../../src/core/mission/types';
import { itemSignal } from '../../../src/core/tools/tools';
import {
  ground,
  mineralAt,
  newMission,
  parkedAt,
  withMinerals,
  withState,
} from '../../support/mission-builder';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import type { SimWorld } from './world';

const EXTRAS = { message: null, damageCount: 0, laserHeld: false };

function surfaceItem(state: MissionState, x: number): ItemState {
  return {
    id: 'near',
    moduleId: 'gyro',
    type: 'surface',
    requires: [],
    x,
    y: ground(state, x, 0) + C.CRYSTAL_HEIGHT,
    z: 0,
    exposed: true,
    collected: false,
    beaconTime: 0,
  };
}

function buriedItemUnder(state: MissionState): ItemState {
  return {
    ...surfaceItem(state, 0),
    type: 'buried',
    requires: ['laser'],
    y: ground(state, 0, 0) - C.BURIED_DEPTH,
    exposed: false,
  };
}

/** The result of the last pulse, from its event. */
function lastPulse(world: SimWorld) {
  const pulse = world.events.findLast((event) => event.type === 'RadarPulse');
  assert.ok(pulse, 'no radar pulse happened');
  return pulse;
}

Given(
  'an uncollected item {int} metres from a lander with the Radar Array',
  function (this: SimWorld, d: number) {
    const parked = parkedAt(
      newMission({ level: { wind: 0 }, params: { radarRadius: 90, radarShowsDirection: true } }),
    );
    this.begin(withState(parked, { items: [surfaceItem(parked, d)] }));
  },
);

Given('a mission on a level with no items', function (this: SimWorld) {
  this.begin(parkedAt(newMission({ level: { wind: 0, items: [] } })));
});

Given('a mission on a level whose only item is already in storage', function (this: SimWorld) {
  const items: LevelConfig['items'] = [
    { id: 'kept', moduleId: 'gyro', type: 'surface', requires: [], x: 40, z: 0 },
  ];
  this.begin(parkedAt(newMission({ level: { wind: 0, items }, collectedItems: ['kept'] })));
});

Given(
  'an uncollected item {int} metres from the lander and a buried mineral {int} metres from it',
  function (this: SimWorld, itemAt: number, mineralFar: number) {
    const parked = parkedAt(newMission({ level: { wind: 0 } }));
    this.begin(
      withState(withMinerals(parked, [mineralAt(parked, 'buried', 0, mineralFar)]), {
        items: [surfaceItem(parked, itemAt)],
      }),
    );
  },
);

Given(
  'a parked lander directly above a buried item it has the tool for',
  function (this: SimWorld) {
    const parked = parkedAt(newMission({ level: { wind: 0 } }));
    const known = withMinerals(parked, [mineralAt(parked, 'surface', 60, 0)]);
    this.begin(withState(known, { items: [buriedItemUnder(parked)] }));
  },
);

Given('a parked lander directly above a buried item it has no tool for', function (this: SimWorld) {
  const parked = parkedAt(newMission({ level: { wind: 0, tools: [], battery: 0, laser: 0 } }));
  const known = withMinerals(parked, [mineralAt(parked, 'surface', 60, 0)]);
  this.begin(withState(known, { items: [buriedItemUnder(parked)] }));
});

Given(
  'a mineral {int} metres from the lander and an item {int} metres from it',
  function (this: SimWorld, mineralNear: number, itemFar: number) {
    const parked = parkedAt(newMission({ level: { wind: 0 } }));
    this.begin(
      withState(withMinerals(parked, [mineralAt(parked, 'surface', mineralNear, 0)]), {
        items: [surfaceItem(parked, itemFar)],
      }),
    );
  },
);

Given(
  'an uncollected item {int} metres from the lander on a level with no buried minerals',
  function (this: SimWorld, d: number) {
    const parked = parkedAt(newMission({ level: { wind: 0 } }));
    const known = withMinerals(parked, [mineralAt(parked, 'surface', 60, 0)]);
    this.begin(withState(known, { items: [surfaceItem(parked, d)] }));
  },
);

Then('the module signal reads {string}', function (this: SimWorld, reading: string) {
  assert.equal(lastPulse(this).signal?.reading, reading);
});

Then('the module signal gives no distance', function (this: SimWorld) {
  const { signal } = lastPulse(this);
  assert.ok(signal);
  assert.equal('distance' in signal, false);
});

Then('the module signal gives its direction', function (this: SimWorld) {
  assert.deepEqual(lastPulse(this).signal?.direction, { x: 1, z: 0 });
});

Then('the item is not located', function (this: SimWorld) {
  assert.equal(itemSignal(this.state).kind, 'unknown');
});

Then('the item is located {int} metres away', function (this: SimWorld, metres: number) {
  const signal = itemSignal(this.state);
  assert.equal(signal.kind, 'located');
  assert.equal(signal.kind === 'located' ? Math.round(signal.distance) : null, metres);
});

Then('no beacon shows on the item', function (this: SimWorld) {
  assert.equal(this.state.items[0]!.beaconTime, 0);
});

Then('the signal status is {string}', function (this: SimWorld, kind: string) {
  assert.equal(itemSignal(this.state).kind, kind);
});

Then('the module signal has no reading yet', function (this: SimWorld) {
  const signal = itemSignal(this.state);
  assert.equal(signal.kind === 'unknown' ? signal.reading : 'other', null);
});

Then('the radar message is {string}', function (this: SimWorld, key: string) {
  const messages = this.events.map((event) => messageForEvent(event)).filter(Boolean);
  assert.equal(messages.at(-1)?.key, key);
});

Then(
  'the HUD still shows a buried mineral about {int} metres away',
  function (this: SimWorld, metres: number) {
    assert.equal(hudView(this.state, EXTRAS).planet?.mineralEcho?.metres, metres);
  },
);

Then('the prompt is {string}', function (this: SimWorld, key: string) {
  assert.equal(hudView(this.state, EXTRAS).prompt?.key, key);
});

Then('the located item is marked as needing a tool', function (this: SimWorld) {
  const signal = itemSignal(this.state);
  assert.equal(signal.kind === 'located' ? signal.reachable : null, false);
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { inLake, newMission } from '../../../../features/support/mission-builder';
import { hudView } from '../hud';

const extras = { message: null, damageCount: 0, laserHeld: false };

describe('T-VM: prompts in a liquid', () => {
  it('says the lander cannot move when it has no turbines', () => {
    const state = inLake(newMission({ level: { wind: 0, tools: [], battery: 0, laser: 0 } }));
    expect(hudView(state, extras).prompt?.key).toBe('sinking');
  });

  it('still explains the turbines when it has them', () => {
    expect(hudView(inLake(newMission({ level: { wind: 0 } })), extras).prompt?.key).toBe(
      'turbines',
    );
  });
});

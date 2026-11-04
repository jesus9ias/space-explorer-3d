// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LAST_LEVEL_ID } from '../../content/levels';
import { INITIAL_ROUTE, route } from '../router';

const select = INITIAL_ROUTE;

describe('router (spec 4.1)', () => {
  it('starts in the level selector', () => {
    expect(select).toEqual({ screen: 'select' });
  });

  it('opens the dossier and comes back', () => {
    const open = route(select, { type: 'openDossier', levelId: 5 });
    expect(open).toEqual({ screen: 'dossier', levelId: 5 });
    expect(route(open, { type: 'back' })).toEqual(select);
  });

  it('opens settings and comes back', () => {
    const open = route(select, { type: 'openSettings' });
    expect(open).toEqual({ screen: 'settings' });
    expect(route(open, { type: 'back' })).toEqual(select);
  });

  it('goes from the selector to the briefing to the mission', () => {
    const briefing = route(select, { type: 'openBriefing', levelId: 3 });
    expect(briefing).toEqual({ screen: 'briefing', levelId: 3 });
    expect(route(briefing, { type: 'launch' })).toEqual({ screen: 'mission', levelId: 3 });
  });

  it('goes back from the briefing', () => {
    const briefing = route(select, { type: 'openBriefing', levelId: 3 });
    expect(route(briefing, { type: 'back' })).toEqual(select);
  });

  it('exits a mission to the selector', () => {
    const mission = { screen: 'mission', levelId: 3 } as const;
    expect(route(mission, { type: 'exitMission', firstFinalCompletion: false })).toEqual(select);
  });

  it('shows the congratulations once, after the first completion of the last level', () => {
    const mission = { screen: 'mission', levelId: LAST_LEVEL_ID } as const;
    const congratulations = route(mission, { type: 'exitMission', firstFinalCompletion: true });
    expect(congratulations).toEqual({ screen: 'congratulations' });
    expect(route(congratulations, { type: 'back' })).toEqual(select);
  });

  it('goes from a mission to the briefing of the next planet', () => {
    const mission = { screen: 'mission', levelId: 3 } as const;
    expect(route(mission, { type: 'nextPlanet' })).toEqual({ screen: 'briefing', levelId: 4 });
  });

  it('stays on the last level, which has no next planet', () => {
    const mission = { screen: 'mission', levelId: LAST_LEVEL_ID } as const;
    expect(route(mission, { type: 'nextPlanet' })).toEqual(mission);
  });

  it('replays through the briefing of the same planet', () => {
    const mission = { screen: 'mission', levelId: 3 } as const;
    expect(route(mission, { type: 'replay' })).toEqual({ screen: 'briefing', levelId: 3 });
  });

  it('ignores an action that does not apply', () => {
    expect(route(select, { type: 'launch' })).toEqual(select);
    expect(route(select, { type: 'nextPlanet' })).toEqual(select);
  });
});

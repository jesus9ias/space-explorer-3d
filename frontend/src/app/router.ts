import { nextLevel } from '../content/levels';

export type Route =
  | { screen: 'select' }
  | { screen: 'dossier'; levelId: number }
  | { screen: 'settings' }
  | { screen: 'storage' }
  | { screen: 'leaderboard' }
  | { screen: 'achievements' }
  | { screen: 'briefing'; levelId: number }
  | { screen: 'mission'; levelId: number }
  | { screen: 'congratulations' };

export type RouteAction =
  | { type: 'openDossier'; levelId: number }
  | { type: 'openSettings' }
  | { type: 'openStorage' }
  | { type: 'openLeaderboard' }
  | { type: 'openAchievements' }
  | { type: 'openBriefing'; levelId: number }
  | { type: 'launch' }
  | { type: 'back' }
  | { type: 'exitMission'; firstFinalCompletion: boolean }
  | { type: 'nextPlanet' }
  | { type: 'replay' };

export const INITIAL_ROUTE: Route = { screen: 'select' };

/** The application states of spec 4.1. An action that does not apply changes nothing. */
export function route(current: Route, action: RouteAction): Route {
  switch (action.type) {
    case 'openDossier':
      return { screen: 'dossier', levelId: action.levelId };
    case 'openSettings':
      return { screen: 'settings' };
    case 'openStorage':
      return { screen: 'storage' };
    case 'openLeaderboard':
      return { screen: 'leaderboard' };
    case 'openAchievements':
      return { screen: 'achievements' };
    case 'openBriefing':
      return { screen: 'briefing', levelId: action.levelId };
    case 'launch':
      return current.screen === 'briefing'
        ? { screen: 'mission', levelId: current.levelId }
        : current;
    case 'back':
      return INITIAL_ROUTE;
    case 'exitMission':
      return action.firstFinalCompletion ? { screen: 'congratulations' } : INITIAL_ROUTE;
    case 'nextPlanet': {
      if (current.screen !== 'mission') return current;
      const next = nextLevel(current.levelId);
      return next ? { screen: 'briefing', levelId: next.id } : current;
    }
    case 'replay':
      return current.screen === 'mission'
        ? { screen: 'briefing', levelId: current.levelId }
        : current;
  }
}

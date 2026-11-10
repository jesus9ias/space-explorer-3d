import type { AchievementTier } from '../content/achievements';
import type {
  AlienKind,
  MineralKind,
  ModuleId,
  RelicId,
  SiteType,
  ToolId,
  WorldType,
} from '../content/types';

/** What the screens show. Viewmodels in app/viewmodels compute these (spec 3.7). */

/** What an on-screen control can hold. */
export type TouchAction =
  'up' | 'down' | 'left' | 'right' | 'thrust' | 'boost' | 'laser' | 'radar' | 'fire';

export interface PromptView {
  key: string;
  params: Record<string, number>;
}

export type CompassView =
  | {
      kind: 'mineral';
      siteType: SiteType;
      distance: number;
      angleDegrees: number;
      /** A carrier still holds it (spec 18.5). */
      held?: boolean;
    }
  | { kind: 'use-radar' }
  | { kind: 'escape'; metresLeft: number }
  | null;

export type SignalView =
  | { kind: 'none' }
  | { kind: 'recovered' }
  | { kind: 'unknown'; reading: 'weak' | 'strong' | null; angleDegrees: number | null }
  | {
      kind: 'located';
      siteType: SiteType;
      distance: number;
      angleDegrees: number;
      reachable: boolean;
    };

export interface MineralEchoView {
  metres: number;
  angleDegrees: number | null;
}

export interface OrbitHudView {
  progressPercent: number;
  boosting: boolean;
}

export interface PlanetHudView {
  altitude: number;
  verticalSpeed: number;
  impactSpeed: number;
  safeImpact: number;
  impactSafe: boolean;
  gravity: number;
  propulsion: 'thrusters' | 'turbines';
  fuelPercent: number;
  fuelReservePercent: number;
  batteryPercent: number | null;
  laserPercent: number | null;
  wind: { strength: number; angleDegrees: number } | null;
  compass: CompassView;
  mineralsCollected: number;
  mineralsTotal: number;
  cargoItems: number;
  /** Null when every remaining item is in cargo, which its own line already says. */
  signal?: SignalView | null;
  mineralEcho?: MineralEchoView | null;
  /** Region II only (spec 18.11). */
  combat?: CombatHudView | null;
  weather?: WeatherHudView | null;
}

export interface WeatherHudView {
  /** Whole seconds of engine fault left, or null with sound engines. */
  faultSeconds: number | null;
  /** The next strike's warning: where it will fall, from the lander. */
  strike: { kind: 'lightning' | 'meteor'; distance: number; angleDegrees: number } | null;
}

export interface CombatHudView {
  target: { kind: AlienKind; hpPercent: number; distance: number } | null;
  /** An alien is charging at the lander. */
  lockedOn: boolean;
  relics: number;
  /** Alien shots the deflector can still absorb (spec 18.7). Shown when above 0. */
  deflector?: number;
  /** Level 24, from the Warlord's arrival to its fall (spec 18.11). */
  warlord?: WarlordHudView;
}

export interface WarlordHudView {
  hpPercent: number;
  shield: 'up' | 'down';
  /** Whole seconds the shield stays down. */
  shieldSeconds?: number;
}

export interface HudView {
  phase: string;
  planetName: string;
  hp: number;
  maxHp: number;
  shieldCharges: number;
  orbit: OrbitHudView | null;
  planet: PlanetHudView | null;
  prompt: PromptView | null;
  underwater: boolean;
  entryFading: boolean;
  damageCount: number;
}

export type LevelHint = 'item' | 'new-tool' | null;

export interface LevelCardView {
  levelId: number;
  icon: string;
  designation: string;
  name: string;
  distanceLy: number;
  gravity: number;
  locked: boolean;
  stars: number;
  bestScore: number | null;
  bestTime: number | null;
  hint?: LevelHint;
  worldType?: WorldType;
  /** The first unlocked planet with no completion. */
  current?: boolean;
  /** Level 24, until the wormhole key is in storage (spec 18.2). */
  warlord?: true;
}

export interface CampaignView {
  done: number;
  total: number;
  stars: number;
  maxStars: number;
  nextLevelId: number | null;
  route: { levelId: number; name: string; state: 'done' | 'current' | 'upcoming' }[];
  /** Region II only: whether the Warlord still stands (spec 18.2). */
  game?: 'warlord' | 'complete';
}

export interface RegionTabView {
  region: 1 | 2;
  selected: boolean;
}

export interface DossierView {
  slug: string;
  icon: string;
  worldType?: WorldType;
  designation: string;
  name: string;
  distanceLy: number;
  massEarths: number;
  gravity: number;
  locked: boolean;
  results: {
    completions: number;
    stars: number;
    bestScore: number | null;
    bestTime: number | null;
    mineralsFound?: number;
    itemsFound?: number;
    itemsTotal?: number;
  } | null;
}

export interface BriefingView {
  levelId: number;
  slug?: string;
  name: string;
  /** Carried minerals only in Region II (spec 18.5). */
  minerals: Record<Exclude<SiteType, 'carried'>, number> & { carried?: number };
  fuel: number;
  battery: number | null;
  laser: number | null;
  hp: number;
  /** Level 24 only: the relics for the Warlord (spec 18.6). */
  warlord?: WarlordBriefingView;
}

export interface WarlordBriefingView {
  /** With the three shards and the lens. */
  canDefeat: boolean;
  shards: number;
  lens: boolean;
  powerCells: number;
  missingShards: number;
  missingLens: boolean;
}

export interface StorageView {
  minerals: { kind: MineralKind; planet: string; found: boolean; count: number }[];
  modules: { id: ModuleId; found: boolean; planet: string | null; equipped: boolean }[];
  /** Region II's relics, once it is open (spec 18.6). */
  relics?: { id: string; relicId: RelicId; planet: string | null; found: boolean }[];
}

export interface LoadoutView {
  isEmpty: boolean;
  used: number;
  slots: number;
  modules: {
    id: ModuleId;
    equipped: boolean;
    recommended: boolean;
    noEffect: boolean;
    canToggle: boolean;
  }[];
}

export type ResultView =
  | {
      kind: 'complete';
      collected: number;
      required: number;
      seconds: number;
      hp: number;
      fuelPercent: number;
      itemsLost: 0;
      /** The wormhole key came home: the way home is open (spec 18.8). */
      wormholeOpen?: true;
    }
  | { kind: 'failed'; cause: string; mineralsLost: number; itemsLost: number }
  | { kind: 'aborted'; collected: number; required: number; itemsLost: number };

export type ScoreRowKey = 'base' | 'minerals' | 'items' | 'fuel' | 'hp' | 'time' | 'aliens' | 'key';

export interface CompleteSummaryView {
  rows: { key: ScoreRowKey; value: number; points: number }[];
  total: number;
  stars: number;
  records: { score: boolean; time: boolean; stars: boolean; topRank: number | null };
  minerals: { kind: MineralKind; amount: number }[];
  modules: ModuleId[];
  achievements: string[];
  tools: ToolId[];
}

export interface LeaderboardView {
  levels: { slug: string; planet: string; bestScore: number; bestTime: number; stars: number }[];
  topRuns: {
    rank: number;
    score: number;
    planet: string;
    time: number;
    date: string;
    player: string;
  }[];
  campaignTotal: number;
}

export interface AchievementsView {
  earned: number;
  total: number;
  items: { id: string; concealed: boolean; date: string | null }[];
  tiers?: { tier: AchievementTier; earned: number; total: number }[];
}

export interface ToastView {
  key: number;
  id: string;
}

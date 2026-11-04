import type { SiteType } from '../content/types';

/** What the screens show. Viewmodels in app/viewmodels compute these (spec 3.7). */

export interface PromptView {
  key: string;
  params: Record<string, number>;
}

export type CompassView =
  | { kind: 'mineral'; siteType: SiteType; distance: number; angleDegrees: number }
  | { kind: 'use-radar' }
  | { kind: 'escape'; metresLeft: number }
  | null;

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

export type ResultView =
  | {
      kind: 'complete';
      collected: number;
      required: number;
      seconds: number;
      hp: number;
      fuelPercent: number;
      itemsLost: 0;
    }
  | { kind: 'failed'; cause: string; mineralsLost: number; itemsLost: number }
  | { kind: 'aborted'; collected: number; required: number; itemsLost: number };

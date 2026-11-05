import { SCORING, TOP_RUNS_KEPT } from '../content/scoring';
import type { MissionState } from '../core/mission/types';
import type { LevelRecord, Save, TopRun } from './save';

/** What the score of a completed mission depends on. */
export interface RunResult {
  requiredMinerals: number;
  itemsInCargo: number;
  /** 0 to 100, of the mission's effective maximum. */
  fuelLeftPercent: number;
  hpLeft: number;
  hpLost: number;
  parTime: number;
  time: number;
}

export interface ScoreBreakdown {
  base: number;
  minerals: number;
  items: number;
  fuel: number;
  hp: number;
  time: number;
  total: number;
}

export interface RecordedRun {
  score: number;
  time: number;
  stars: number;
  date: string;
}

const EMPTY_RECORD: LevelRecord = { completions: 0, bestScore: 0, bestTime: 0, stars: 0 };

export function runResultOf(state: MissionState): RunResult {
  const { params } = state;
  return {
    requiredMinerals: state.minerals.length,
    itemsInCargo: state.items.filter((item) => item.collected).length,
    fuelLeftPercent: params.fuel > 0 ? (state.fuel / params.fuel) * 100 : 0,
    hpLeft: state.hp,
    hpLost: Math.max(0, params.hp - state.hp),
    parTime: params.level.parTime,
    time: state.time,
  };
}

/** The formula of spec 7.7. The rounding down falls on the time row, so the rows add up. */
export function scoreBreakdown(run: RunResult): ScoreBreakdown {
  const base = SCORING.BASE;
  const minerals = SCORING.PER_MINERAL * run.requiredMinerals;
  const items = SCORING.PER_ITEM * run.itemsInCargo;
  const hp = SCORING.PER_HP * run.hpLeft;
  const exactFuel = SCORING.PER_FUEL_PERCENT * run.fuelLeftPercent;
  const exactTime = SCORING.PER_SECOND_UNDER_PAR * Math.max(0, run.parTime - run.time);
  const whole = base + minerals + items + hp;
  const total = Math.floor(whole + exactFuel + exactTime);
  const fuel = Math.floor(exactFuel);
  return { base, minerals, items, fuel, hp, time: total - whole - fuel, total };
}

export function starsFor(run: RunResult): number {
  if (run.time > run.parTime) return 1;
  return run.hpLost === 0 ? 3 : 2;
}

/** Each best updates alone, and they can come from different runs (spec 7.8). */
export function recordRun(save: Save, levelId: number, run: RecordedRun): Save {
  const record = save.levels[levelId] ?? EMPTY_RECORD;
  // A best time of 0 is a level completed before scores existed.
  const fasterTime = record.bestTime === 0 || run.time < record.bestTime;
  const entry: TopRun = {
    score: run.score,
    levelId,
    time: run.time,
    date: run.date,
    player: save.settings.playerName,
  };
  return {
    ...save,
    levels: {
      ...save.levels,
      [levelId]: {
        ...record,
        bestScore: Math.max(record.bestScore, run.score),
        bestTime: fasterTime ? run.time : record.bestTime,
        stars: Math.max(record.stars, run.stars),
      },
    },
    // The sort is stable and the new run goes last, so the older run stays ahead on a tie.
    topRuns: [...save.topRuns, entry].sort((a, b) => b.score - a.score).slice(0, TOP_RUNS_KEPT),
  };
}

export function campaignTotal(save: Save): number {
  return Object.values(save.levels).reduce((sum, record) => sum + record.bestScore, 0);
}

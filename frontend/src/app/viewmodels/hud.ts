import { launchProgress } from '../../content/launch';
import { SHARDS_NEEDED } from '../../core/combat/warlord';
import { impactOf, isInWater } from '../../core/flight/flight';
import { escapeReserve } from '../../core/flight/reserve';
import type { GameEvent } from '../../core/mission/events';
import type { MissionState } from '../../core/mission/types';
import { groundY, seaHeight } from '../../core/terrain/terrain';
import {
  canReach,
  compass,
  hasUnknownItem,
  itemSignal,
  itemToDigHere,
  mineralEcho,
} from '../../core/tools/tools';
import type {
  CombatHudView,
  CompassView,
  WarlordHudView,
  HudView,
  MineralEchoView,
  PlanetHudView,
  PromptView,
  SignalView,
  WeatherHudView,
} from '../../ui/view-types';

const TINT_OFFSET = 1.5;

const MESSAGE_SECONDS = { short: 2, long: 3, warning: 0.6 };

export interface HudExtras {
  message: PromptView | null;
  damageCount: number;
  laserHeld: boolean;
}

export interface TimedMessage extends PromptView {
  seconds: number;
}

const percent = (value: number, maximum: number) =>
  maximum > 0 ? Math.round((value / maximum) * 100) : 0;
const oneDecimal = (value: number) => Math.round(value * 10) / 10;
const angleOf = (x: number, z: number) => Math.round((Math.atan2(z, x) * 180) / Math.PI);

export const isOnPlanet = (state: MissionState) =>
  ['ENTRY', 'DESCENT', 'SURFACE', 'ESCAPE'].includes(state.phase);

/** Under the liquid: the screen is tinted, and the sound is muffled (spec 9.4). */
export const isTinted = (state: MissionState) =>
  isOnPlanet(state) &&
  state.params.level.liquid !== 'none' &&
  state.lander.y + TINT_OFFSET < seaHeight(state.params.level);

function compassView(state: MissionState): CompassView {
  const reading = compass(state);
  if (reading?.kind !== 'mineral') return reading;
  return {
    kind: 'mineral',
    siteType: reading.siteType,
    distance: Math.round(reading.distance),
    angleDegrees: angleOf(reading.dx, reading.dz),
    ...(reading.held && { held: true }),
  };
}

/** The Warlord's HP and shield, while it stands (spec 18.11). */
function warlordView(state: MissionState): WarlordHudView | undefined {
  const warlord = state.warlord;
  if (!warlord?.alive) return undefined;
  const hpPercent = percent(warlord.hp, state.bossConstants.BOSS_HP);
  if (warlord.shieldDown <= 0) return { hpPercent, shield: 'up' };
  return { hpPercent, shield: 'down', shieldSeconds: Math.ceil(warlord.shieldDown) };
}

/** The locked target, an alien charging, and the relics in cargo (spec 18.11). */
function combatView(state: MissionState): CombatHudView | null {
  if (state.aliens.length === 0 && !state.warlord) return null;
  const warlord = warlordView(state);
  const target = state.aliens.find((alien) => alien.id === state.target && alien.alive);
  const { lander } = state;
  return {
    target: target
      ? {
          kind: target.kind,
          hpPercent: percent(target.hp, state.combat.ALIEN_KINDS[target.kind].hp),
          distance: Math.round(Math.hypot(target.x - lander.x, target.z - lander.z)),
        }
      : null,
    lockedOn: state.aliens.some((alien) => alien.alive && alien.charge > 0),
    relics: state.relics.filter((relic) => relic.collected).length,
    deflector: state.deflectorCharges,
    ...(warlord && { warlord }),
  };
}

/** The engine fault and the next strike's warning (spec 18.11). */
function weatherView(state: MissionState): WeatherHudView | null {
  const { lander, weather } = state;
  const warnings = [
    { kind: 'lightning' as const, warning: weather.lightning?.warning },
    { kind: 'meteor' as const, warning: weather.meteors?.warning },
  ].filter((entry) => entry.warning);
  const next = warnings.sort(
    (a, b) => (a.warning?.timeLeft ?? Infinity) - (b.warning?.timeLeft ?? Infinity),
  )[0];
  const faultSeconds = weather.faultTime > 0 ? Math.ceil(weather.faultTime) : null;
  const strike = next?.warning
    ? {
        kind: next.kind,
        distance: Math.round(Math.hypot(next.warning.x - lander.x, next.warning.z - lander.z)),
        angleDegrees: angleOf(next.warning.x - lander.x, next.warning.z - lander.z),
      }
    : null;
  if (faultSeconds === null && !strike) return null;
  return { faultSeconds, strike };
}

function signalView(state: MissionState): SignalView | null {
  const signal = itemSignal(state);
  switch (signal.kind) {
    case 'clear':
      return null;
    case 'unknown':
      return {
        kind: 'unknown',
        reading: signal.reading,
        angleDegrees: signal.direction && angleOf(signal.direction.x, signal.direction.z),
      };
    case 'located':
      return {
        kind: 'located',
        siteType: signal.siteType,
        distance: Math.round(signal.distance),
        angleDegrees: angleOf(signal.dx, signal.dz),
        reachable: signal.reachable,
      };
    default:
      return signal;
  }
}

function mineralEchoView(state: MissionState): MineralEchoView | null {
  const echo = mineralEcho(state);
  if (!echo) return null;
  return {
    metres: echo.distance,
    angleDegrees: echo.direction && angleOf(echo.direction.x, echo.direction.z),
  };
}

function planetView(state: MissionState): PlanetHudView {
  const c = state.constants;
  const { params, lander } = state;
  const { level } = params;
  const inWater = isInWater(level, lander.y, c);
  const impact = impactOf(lander.vy, lander.vx, lander.vz, c);
  const hasWind = !lander.parked && !inWater;
  return {
    altitude: Math.round(lander.y - groundY(level, state.craters, lander.x, lander.z)),
    verticalSpeed: oneDecimal(lander.vy),
    impactSpeed: oneDecimal(impact),
    safeImpact: params.safeImpact,
    impactSafe: impact <= params.safeImpact,
    gravity: level.gravity,
    propulsion: inWater ? 'turbines' : 'thrusters',
    fuelPercent: percent(state.fuel, params.fuel),
    fuelReservePercent: Math.min(100, percent(escapeReserve(level.gravity, c), params.fuel)),
    batteryPercent: params.tools.includes('turbines')
      ? percent(state.battery, params.battery)
      : null,
    laserPercent: params.tools.includes('laser') ? percent(state.laser, params.laser) : null,
    wind: hasWind
      ? {
          strength: oneDecimal(Math.hypot(state.wind.x, state.wind.z)),
          angleDegrees: angleOf(state.wind.x, state.wind.z),
        }
      : null,
    compass: compassView(state),
    mineralsCollected: state.minerals.filter((mineral) => mineral.collected).length,
    mineralsTotal: state.minerals.length,
    cargoItems: state.items.filter((item) => item.collected).length,
    signal: signalView(state),
    mineralEcho: mineralEchoView(state),
    combat: combatView(state),
    weather: weatherView(state),
  };
}

const prompt = (key: string, params: Record<string, number> = {}): PromptView => ({ key, params });

/** What to do parked over a located buried item, if anything. */
function itemSitePrompt(state: MissionState): PromptView | null {
  const item = itemToDigHere(state);
  if (!item) return null;
  if (!canReach(state, item)) return prompt('signalNeedsTool');
  return state.laser > 0 ? prompt('dig') : null;
}

function parkedPrompt(state: MissionState): PromptView {
  const c = state.constants;
  const { lander } = state;
  const buried = state.minerals.filter(
    (mineral) => mineral.type === 'buried' && !mineral.exposed && !mineral.collected,
  );
  if (buried.length > 0 && state.laser <= 0) return prompt('laserDepleted');
  const onSite = buried.some(
    (mineral) =>
      mineral.detected && Math.hypot(mineral.x - lander.x, mineral.z - lander.z) < c.CRATER_RADIUS,
  );
  if (onSite) return prompt('dig');
  const onItem = itemSitePrompt(state);
  if (onItem) return onItem;
  if (buried.some((mineral) => !mineral.detected)) return prompt('hopRadar');
  return prompt(hasUnknownItem(state) ? 'hopSignal' : 'hop');
}

/** The lights' count in words, because color cannot be the only signal (spec 10.3). */
function launchPrompt(state: MissionState): PromptView {
  const { door, exit, greenLights } = launchProgress(
    state.phaseTime,
    state.constants.DEPARTURE_TIME,
  );
  if (exit > 0) return prompt('leaving');
  return door < 1 ? prompt('launchDoor') : prompt('launchLights', { lights: greenLights });
}

/** The beam on its armor, or a disruptor ready in its range (spec 18.11). */
function warlordPromptFor(state: MissionState): PromptView | null {
  const warlord = state.warlord;
  if (!warlord?.alive) return null;
  if (warlord.scattering) return prompt('beamScatters');
  const ready =
    warlord.arriving <= 0 &&
    warlord.shieldDown <= 0 &&
    warlord.disruptorCooldown <= 0 &&
    (state.params.shards ?? 0) >= SHARDS_NEEDED;
  const { lander } = state;
  const center = { x: lander.x, y: lander.y + state.constants.LANDER_CENTER_HEIGHT, z: lander.z };
  const reach = Math.hypot(warlord.x - center.x, warlord.y - center.y, warlord.z - center.z);
  return ready && reach <= state.bossConstants.DISRUPTOR_RANGE ? prompt('disruptor') : null;
}

function promptFor(state: MissionState, extras: HudExtras): PromptView | null {
  const { lander, phase } = state;
  if (phase === 'EXPLODING' || phase === 'ENTRY') return null;
  if (extras.message) return extras.message;
  if (phase === 'DEPARTURE') return launchPrompt(state);
  if (phase === 'ORBIT') return prompt('orbitControls');
  if (!isOnPlanet(state)) return null;

  if (isInWater(state.params.level, lander.y, state.constants)) {
    return prompt(state.params.tools.includes('turbines') ? 'turbines' : 'sinking');
  }
  if (state.noTarget) return prompt('noTarget');
  const warlordPrompt = warlordPromptFor(state);
  if (warlordPrompt) return warlordPrompt;
  if (extras.laserHeld && !lander.parked && !state.target) return prompt('landFirst');
  if (state.target && !state.firing) return prompt('fire');
  if (phase === 'ESCAPE') {
    if (lander.parked) return itemSitePrompt(state) ?? prompt('escapeHold');
    return prompt('escapeClimb', { metres: Math.ceil(state.constants.START_ALTITUDE - lander.y) });
  }
  return lander.parked ? parkedPrompt(state) : prompt('brake');
}

export function hudView(state: MissionState, extras: HudExtras): HudView {
  const onPlanet = isOnPlanet(state);
  const { orbit, params } = state;
  return {
    phase: state.phase,
    planetName: params.level.name,
    hp: state.hp,
    maxHp: params.hp,
    shieldCharges: state.shieldCharges,
    orbit:
      state.phase === 'ORBIT'
        ? { progressPercent: percent(orbit.distance, orbit.goal), boosting: state.boosting }
        : null,
    planet: onPlanet ? planetView(state) : null,
    prompt: promptFor(state, extras),
    underwater: isTinted(state),
    entryFading: state.phase === 'ENTRY',
    damageCount: extras.damageCount,
  };
}

const TOUCH_PROMPTS = new Set([
  'orbitControls',
  'brake',
  'turbines',
  'hop',
  'hopRadar',
  'hopSignal',
  'dig',
  'escapeHold',
  'cannotDrive',
  'radarFound',
  'fire',
  'disruptor',
]);

/** With no keyboard, the prompts name the on-screen buttons. */
export function promptForTouch(view: HudView): HudView {
  if (!view.prompt || !TOUCH_PROMPTS.has(view.prompt.key)) return view;
  return { ...view, prompt: { ...view.prompt, key: `touch_${view.prompt.key}` } };
}

export function messageForEvent(event: GameEvent): TimedMessage | null {
  const message = (key: string, seconds: number, params: Record<string, number> = {}) => ({
    key,
    params,
    seconds,
  });
  switch (event.type) {
    case 'CannotDrive':
      return message('cannotDrive', MESSAGE_SECONDS.short);
    case 'MineralExposed':
    case 'ItemExposed':
      return message('mineralExposed', MESSAGE_SECONDS.short);
    case 'MineralCollected':
      return message('mineralCollected', MESSAGE_SECONDS.short);
    case 'ItemCollected':
      return message('itemCollected', MESSAGE_SECONDS.long);
    case 'EscapeWarning':
      return message('earlyEscape', MESSAGE_SECONDS.warning, { metres: event.metresLeft });
    case 'RadarPulse':
      // This order keeps the message from contradicting what the screen shows (spec 7.3).
      if (event.result === 'found') return message('radarFound', MESSAGE_SECONDS.long);
      if (event.signal?.reading === 'located') {
        return message('radarSignalLocated', MESSAGE_SECONDS.long);
      }
      if (event.result === 'distance') {
        return message('radarDistance', MESSAGE_SECONDS.long, { metres: event.distance });
      }
      if (event.signal?.reading === 'strong') {
        return message('radarSignalStrong', MESSAGE_SECONDS.long);
      }
      if (event.signal?.reading === 'weak') {
        return message('radarSignalWeak', MESSAGE_SECONDS.long);
      }
      return message('radarNoSignal', MESSAGE_SECONDS.short);
    case 'SignalLeftBehind':
      return message('escapeSignalLeft', MESSAGE_SECONDS.long);
    case 'EngineFault':
      return message('engineFault', MESSAGE_SECONDS.long);
    case 'DisruptorIncomplete':
      return message('disruptorIncomplete', MESSAGE_SECONDS.long, { shards: event.shards });
    case 'StrikeWarning':
      // A meteor has the HUD warning; only lightning has a prompt (spec 18.11).
      return event.kind === 'lightning'
        ? message('lightningIncoming', MESSAGE_SECONDS.short)
        : null;
    default:
      return null;
  }
}

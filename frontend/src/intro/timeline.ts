import { INTRO_SCENES, type IntroSceneKey } from '../content/intro';

/** @param paragraph 0-based, or null on the start screen. */
export function activeSceneKey(paragraph: number | null): IntroSceneKey {
  let key: IntroSceneKey = 'space';
  if (paragraph === null) return key;
  for (const scene of INTRO_SCENES) {
    if (scene.startParagraph !== null && scene.startParagraph <= paragraph) key = scene.key;
  }
  return key;
}

const ENTER_DIRECTIONS = [
  'from-bottom',
  'from-right',
  'from-center',
  'from-top',
  'from-left',
] as const;

export function enterDirection(paragraph: number) {
  return ENTER_DIRECTIONS[paragraph % ENTER_DIRECTIONS.length]!;
}

/** The part of a line that has been typed out so far. */
export function typedText(text: string, elapsedMs: number, msPerCharacter: number): string {
  return text.slice(0, Math.floor(elapsedMs / msPerCharacter));
}

export interface Star {
  x: number;
  y: number;
  r: number;
  delay: number;
  /** 0 is far: small, and drifts less. 1 is near: larger, and drifts more. */
  layer: 0 | 1;
}

/** Deterministic, in [0, 1). A fract(sin) hash disperses with no visible lattice. */
function hash(n: number): number {
  const s = Math.sin(n) * 43758.5453;
  return s - Math.floor(s);
}

/** A star field across the 0 to 100 viewBox. The seed gives each scene its own sky. */
export function makeStars(count: number, seed = 0): Star[] {
  const base = seed * 100 + 1;
  return Array.from({ length: count }, (_, i) => {
    const n = base + i;
    const r = 0.25 + hash(n * 3.17 + 1.3) * 0.7;
    return {
      x: hash(n * 12.9898) * 100,
      y: hash(n * 78.233 + 4.1) * 100,
      r,
      delay: hash(n * 5.71 + 2.9) * 4,
      layer: r < 0.6 ? 0 : 1,
    };
  });
}

export interface Building {
  x: number;
  w: number;
  h: number;
}

export interface CityWindow {
  x: number;
  y: number;
  /** About a third go dark as night falls: the energy crisis. */
  dim: boolean;
  delay: number;
}

/** A varied number of lit windows per building, stable across renders. */
export function cityWindows(building: Building, index: number): CityWindow[] {
  const cols = Math.max(1, Math.min(3, Math.round(building.w / 3.2)));
  const rows = Math.max(1, Math.min(4, Math.floor(building.h / 12)));
  const marginX = building.w * 0.24;
  const stepX = cols > 1 ? (building.w - 2 * marginX) / (cols - 1) : 0;
  const topY = 100 - building.h + 5;
  const windows: CityWindow[] = [];
  let k = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if ((index * 7 + row * 13 + col * 5) % 10 < 6) {
        windows.push({
          x: building.x + marginX + col * stepX,
          y: topY + row * 6,
          dim: (index * 3 + row + col) % 3 === 0,
          delay: ((index * 2 + k) % 7) * 0.6,
        });
      }
      k++;
    }
  }
  // A building never starts fully dark.
  if (windows.length < 2) {
    windows.push({ x: building.x + marginX, y: topY, dim: false, delay: 0 });
    windows.push({
      x: building.x + building.w - marginX - 1.4,
      y: topY + 6,
      dim: index % 2 === 0,
      delay: 1.2,
    });
  }
  return windows;
}

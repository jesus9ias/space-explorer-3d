import type { AlienKind, SiteType } from '../types';

export interface BakedAlien {
  kind: AlienKind;
  x: number;
  z: number;
  y?: number;
  /** The index of the mineral it guards, or of the one a carrier holds. */
  guards?: number;
  holds?: number;
  relic?: true;
}

export interface BakedLevel {
  landingDir: [number, number, number];
  minerals: { type: SiteType; x: number; z: number }[];
  items: { x: number; z: number }[];
  aliens?: BakedAlien[];
}

// Written by tools/bake-levels.ts. Do not edit by hand.
export const BAKED_SITES: Record<string, BakedLevel> = {
  verdania: {
    landingDir: [0.32, 0.48, -0.24],
    minerals: [
      {
        type: 'surface',
        x: -49.65,
        z: 63.27,
      },
      {
        type: 'surface',
        x: -102.85,
        z: 12.85,
      },
    ],
    items: [
      {
        x: 103.34,
        z: -23.93,
      },
      {
        x: 25.47,
        z: 34.75,
      },
    ],
    aliens: [],
  },
  ferrum: {
    landingDir: [-0.06, 0.24, 0.04],
    minerals: [
      {
        type: 'surface',
        x: -59.91,
        z: -52.69,
      },
      {
        type: 'surface',
        x: -10.02,
        z: 56.68,
      },
      {
        type: 'surface',
        x: -5.82,
        z: 106.96,
      },
    ],
    items: [
      {
        x: -45.85,
        z: -87.63,
      },
    ],
    aliens: [],
  },
  glacius: {
    landingDir: [0.05, -0.44, -0.4],
    minerals: [
      {
        type: 'underwater',
        x: 104.91,
        z: -0.15,
      },
      {
        type: 'buried',
        x: -17.76,
        z: 42.87,
      },
      {
        type: 'surface',
        x: 67.73,
        z: 64.11,
      },
      {
        type: 'surface',
        x: -2.2,
        z: -44.35,
      },
      {
        type: 'surface',
        x: -65.87,
        z: 52.6,
      },
    ],
    items: [
      {
        x: 7.97,
        z: -105.83,
      },
    ],
    aliens: [],
  },
  aridus: {
    landingDir: [-0.32, 0.02, -0.02],
    minerals: [
      {
        type: 'surface',
        x: -107.18,
        z: -24.62,
      },
      {
        type: 'surface',
        x: 52.23,
        z: -86.99,
      },
      {
        type: 'surface',
        x: 44.8,
        z: -23.64,
      },
    ],
    items: [
      {
        x: 54.6,
        z: 50.9,
      },
    ],
    aliens: [],
  },
  caldera: {
    landingDir: [0.5, -0.38, 0.37],
    minerals: [
      {
        type: 'surface',
        x: 88.36,
        z: 31.11,
      },
      {
        type: 'surface',
        x: 71.63,
        z: -43.74,
      },
      {
        type: 'surface',
        x: -45.21,
        z: 56.76,
      },
    ],
    items: [
      {
        x: 31.03,
        z: 37.4,
      },
    ],
    aliens: [],
  },
  maris: {
    landingDir: [0.16, -0.16, 0.13],
    minerals: [
      {
        type: 'underwater',
        x: 97.59,
        z: -39.28,
      },
      {
        type: 'underwater',
        x: 64.76,
        z: -77.47,
      },
      {
        type: 'surface',
        x: 29,
        z: 50.33,
      },
      {
        type: 'surface',
        x: -37.23,
        z: -20.09,
      },
    ],
    items: [
      {
        x: 107.64,
        z: 6.98,
      },
    ],
    aliens: [],
  },
  cavus: {
    landingDir: [0.06, -0.48, 0.33],
    minerals: [
      {
        type: 'buried',
        x: -108.31,
        z: -18.28,
      },
      {
        type: 'surface',
        x: -36.53,
        z: 64.02,
      },
      {
        type: 'surface',
        x: 4.24,
        z: 105.46,
      },
      {
        type: 'surface',
        x: -81.37,
        z: 58.35,
      },
    ],
    items: [
      {
        x: 40.8,
        z: 27.22,
      },
    ],
    aliens: [],
  },
  toxina: {
    landingDir: [0.04, -0.13, 0.25],
    minerals: [
      {
        type: 'underwater',
        x: 60.45,
        z: 31.72,
      },
      {
        type: 'surface',
        x: -43.52,
        z: -66.65,
      },
      {
        type: 'surface',
        x: 45.42,
        z: -99.73,
      },
      {
        type: 'surface',
        x: 22.84,
        z: 69.55,
      },
    ],
    items: [
      {
        x: -47.1,
        z: 78.77,
      },
    ],
    aliens: [],
  },
  crystalis: {
    landingDir: [-0.05, 0.37, 0.16],
    minerals: [
      {
        type: 'underwater',
        x: 92.73,
        z: 27.99,
      },
      {
        type: 'buried',
        x: -98.89,
        z: 44.85,
      },
      {
        type: 'surface',
        x: -1.69,
        z: 64.74,
      },
      {
        type: 'surface',
        x: 85.3,
        z: -60.79,
      },
    ],
    items: [
      {
        x: 21.34,
        z: -90.09,
      },
    ],
    aliens: [],
  },
  procella: {
    landingDir: [0.16, -0.46, -0.32],
    minerals: [
      {
        type: 'surface',
        x: 72.03,
        z: 36.99,
      },
      {
        type: 'surface',
        x: 49.41,
        z: -51.55,
      },
      {
        type: 'surface',
        x: -75.7,
        z: 48.58,
      },
      {
        type: 'surface',
        x: -54.31,
        z: -26.17,
      },
    ],
    items: [
      {
        x: -94.29,
        z: 5.94,
      },
    ],
    aliens: [],
  },
  ferrox: {
    landingDir: [0.18, -0.4, 0.21],
    minerals: [
      {
        type: 'underwater',
        x: 62.61,
        z: 18.42,
      },
      {
        type: 'underwater',
        x: -54.9,
        z: 3.56,
      },
      {
        type: 'buried',
        x: 28.28,
        z: -45.84,
      },
      {
        type: 'surface',
        x: -28.41,
        z: -38.43,
      },
      {
        type: 'surface',
        x: 83.71,
        z: -25.68,
      },
    ],
    items: [
      {
        x: 95.58,
        z: 48.84,
      },
    ],
    aliens: [],
  },
  terminus: {
    landingDir: [0.12, 0.44, 0.09],
    minerals: [
      {
        type: 'underwater',
        x: 52.96,
        z: -95.52,
      },
      {
        type: 'underwater',
        x: 79.54,
        z: -45.03,
      },
      {
        type: 'buried',
        x: -92.46,
        z: -25.07,
      },
      {
        type: 'buried',
        x: -38.96,
        z: 39.24,
      },
      {
        type: 'surface',
        x: 3.21,
        z: 64.21,
      },
      {
        type: 'surface',
        x: 12.54,
        z: -44.33,
      },
    ],
    items: [],
    aliens: [],
  },
  umbra: {
    landingDir: [0.34, -0.35, 0.27],
    minerals: [
      {
        type: 'buried',
        x: -132.78,
        z: -25.68,
      },
      {
        type: 'surface',
        x: 104.84,
        z: 210.75,
      },
      {
        type: 'surface',
        x: 121.65,
        z: 23.12,
      },
      {
        type: 'carried',
        x: -80.02,
        z: 110.1,
      },
    ],
    items: [
      {
        x: 135.92,
        z: -115.43,
      },
    ],
    aliens: [
      {
        kind: 'carrier',
        x: -80.02,
        z: 110.1,
        holds: 3,
      },
      {
        kind: 'sentinel',
        x: -4.35,
        z: -220.42,
        relic: true,
      },
      {
        kind: 'sentinel',
        x: -134.37,
        z: -32.97,
        guards: 0,
      },
    ],
  },
  pyra: {
    landingDir: [0.46, -0.35, 0.43],
    minerals: [
      {
        type: 'surface',
        x: -142.41,
        z: -59.63,
      },
      {
        type: 'surface',
        x: -102.71,
        z: -58.75,
      },
      {
        type: 'surface',
        x: -72.56,
        z: 111.25,
      },
      {
        type: 'carried',
        x: -88.65,
        z: -124.15,
      },
    ],
    items: [
      {
        x: -15.29,
        z: 118.74,
      },
    ],
    aliens: [
      {
        kind: 'carrier',
        x: -88.65,
        z: -124.15,
        holds: 3,
      },
      {
        kind: 'drone',
        x: -183.04,
        z: 103.13,
        relic: true,
      },
      {
        kind: 'sentinel',
        x: -154.98,
        z: -54.14,
        guards: 0,
      },
      {
        kind: 'sentinel',
        x: -111.44,
        z: -69.57,
        guards: 1,
      },
      {
        kind: 'sentinel',
        x: -65.91,
        z: 103.91,
        guards: 2,
      },
    ],
  },
  nimbara: {
    landingDir: [-0.34, -0.22, 0.38],
    minerals: [
      {
        type: 'buried',
        x: 164.36,
        z: 20.89,
      },
      {
        type: 'surface',
        x: 151.05,
        z: 197.21,
      },
      {
        type: 'surface',
        x: 232.97,
        z: 33.74,
      },
      {
        type: 'carried',
        x: 79.66,
        z: -112.6,
      },
    ],
    items: [
      {
        x: 36.37,
        z: 140.79,
      },
    ],
    aliens: [
      {
        kind: 'carrier',
        x: 79.66,
        z: -112.6,
        holds: 3,
      },
      {
        kind: 'drone',
        x: 212.25,
        z: -64.32,
        relic: true,
      },
      {
        kind: 'sentinel',
        x: 157.63,
        z: 12.77,
        guards: 0,
      },
      {
        kind: 'sentinel',
        x: 150.31,
        z: 204.41,
        guards: 1,
      },
      {
        kind: 'sentinel',
        x: 223.23,
        z: 37.78,
        guards: 2,
      },
      {
        kind: 'interceptor',
        x: 1.21,
        z: -0.88,
        y: 281.65,
      },
    ],
  },
  thalassa: {
    landingDir: [0.25, 0.32, -0.11],
    minerals: [
      {
        type: 'underwater',
        x: 109.87,
        z: 159.94,
      },
      {
        type: 'underwater',
        x: 121.47,
        z: -5.81,
      },
      {
        type: 'surface',
        x: -50.13,
        z: -201.39,
      },
      {
        type: 'carried',
        x: 46.7,
        z: -141.49,
      },
    ],
    items: [
      {
        x: -37.48,
        z: 112.43,
      },
    ],
    aliens: [
      {
        kind: 'carrier',
        x: 46.7,
        z: -141.49,
        holds: 3,
      },
      {
        kind: 'drone',
        x: -134.02,
        z: -197.5,
        relic: true,
      },
      {
        kind: 'sentinel',
        x: 117.48,
        z: -16.82,
        guards: 1,
      },
      {
        kind: 'sentinel',
        x: -46.79,
        z: -206.75,
        guards: 2,
      },
      {
        kind: 'drone',
        x: 46.7,
        z: -141.49,
        guards: 3,
      },
      {
        kind: 'interceptor',
        x: -28.82,
        z: -6.85,
        y: 331.82,
      },
    ],
  },
  vitriola: {
    landingDir: [0.35, -0.13, -0.28],
    minerals: [
      {
        type: 'underwater',
        x: -116.17,
        z: -74.41,
      },
      {
        type: 'buried',
        x: 74.2,
        z: 227.16,
      },
      {
        type: 'surface',
        x: 69.79,
        z: 168.33,
      },
      {
        type: 'surface',
        x: -68.46,
        z: 150.01,
      },
      {
        type: 'carried',
        x: 36.98,
        z: 241.88,
      },
    ],
    items: [
      {
        x: -137.6,
        z: 49.1,
      },
    ],
    aliens: [
      {
        kind: 'carrier',
        x: 36.98,
        z: 241.88,
        holds: 4,
      },
      {
        kind: 'sentinel',
        x: -6.34,
        z: 135.13,
        relic: true,
      },
      {
        kind: 'sentinel',
        x: 71.36,
        z: 214.02,
        guards: 1,
      },
      {
        kind: 'sentinel',
        x: 77.29,
        z: 166.39,
        guards: 2,
      },
      {
        kind: 'drone',
        x: -68.46,
        z: 150.01,
        guards: 3,
      },
      {
        kind: 'drone',
        x: 36.98,
        z: 241.88,
        guards: 4,
      },
      {
        kind: 'interceptor',
        x: -0.83,
        z: -0.84,
        y: 226.3,
      },
    ],
  },
  fulgora: {
    landingDir: [-0.05, 0.08, -0.46],
    minerals: [
      {
        type: 'surface',
        x: 13.18,
        z: -269.03,
      },
      {
        type: 'surface',
        x: 140.56,
        z: 19.26,
      },
      {
        type: 'surface',
        x: 123.21,
        z: 182.13,
      },
      {
        type: 'carried',
        x: 55.24,
        z: -177.5,
      },
      {
        type: 'carried',
        x: -84.12,
        z: 236.2,
      },
    ],
    items: [
      {
        x: -7.24,
        z: -181.76,
      },
    ],
    aliens: [
      {
        kind: 'carrier',
        x: 55.24,
        z: -177.5,
        holds: 3,
      },
      {
        kind: 'carrier',
        x: -84.12,
        z: 236.2,
        holds: 4,
      },
      {
        kind: 'drone',
        x: 103.1,
        z: 99.14,
        relic: true,
      },
      {
        kind: 'sentinel',
        x: 23.9,
        z: -264.94,
        guards: 0,
      },
      {
        kind: 'sentinel',
        x: 139.73,
        z: 8.95,
        guards: 1,
      },
      {
        kind: 'sentinel',
        x: 129.31,
        z: 172.87,
        guards: 2,
      },
      {
        kind: 'drone',
        x: 55.24,
        z: -177.5,
        guards: 3,
      },
      {
        kind: 'interceptor',
        x: -0.01,
        z: 52.64,
        y: 315.51,
      },
      {
        kind: 'interceptor',
        x: -24.77,
        z: 0.94,
        y: 381.92,
      },
    ],
  },
  glaciem: {
    landingDir: [-0.18, -0.08, -0.39],
    minerals: [
      {
        type: 'underwater',
        x: 171.58,
        z: -126.45,
      },
      {
        type: 'buried',
        x: 118.35,
        z: -180.92,
      },
      {
        type: 'surface',
        x: -179.68,
        z: 101.07,
      },
      {
        type: 'surface',
        x: -240.85,
        z: 97.78,
      },
      {
        type: 'carried',
        x: 101.81,
        z: -109.27,
      },
    ],
    items: [
      {
        x: 61.29,
        z: 151.51,
      },
    ],
    aliens: [
      {
        kind: 'carrier',
        x: 101.81,
        z: -109.27,
        holds: 4,
      },
      {
        kind: 'sentinel',
        x: 58.45,
        z: -206.76,
        relic: true,
      },
      {
        kind: 'sentinel',
        x: 118.11,
        z: -174.02,
        guards: 1,
      },
      {
        kind: 'sentinel',
        x: -189.67,
        z: 98.94,
        guards: 2,
      },
      {
        kind: 'drone',
        x: -240.85,
        z: 97.78,
        guards: 3,
      },
      {
        kind: 'drone',
        x: 101.81,
        z: -109.27,
        guards: 4,
      },
      {
        kind: 'interceptor',
        x: 0.01,
        z: 1.75,
        y: 267.54,
      },
      {
        kind: 'interceptor',
        x: -1.55,
        z: 5.37,
        y: 507.78,
      },
    ],
  },
  spectra: {
    landingDir: [0.01, -0.49, -0.45],
    minerals: [
      {
        type: 'underwater',
        x: -239.18,
        z: -8.56,
      },
      {
        type: 'buried',
        x: 168.66,
        z: -34.88,
      },
      {
        type: 'surface',
        x: 142.06,
        z: -221.4,
      },
      {
        type: 'surface',
        x: 157.29,
        z: -167.55,
      },
      {
        type: 'carried',
        x: -195.35,
        z: 74.34,
      },
      {
        type: 'carried',
        x: -1.7,
        z: -125.63,
      },
    ],
    items: [
      {
        x: 82.17,
        z: -114.98,
      },
    ],
    aliens: [
      {
        kind: 'carrier',
        x: -195.35,
        z: 74.34,
        holds: 4,
      },
      {
        kind: 'carrier',
        x: -1.7,
        z: -125.63,
        holds: 5,
      },
      {
        kind: 'drone',
        x: 192.83,
        z: 175.03,
        relic: true,
      },
      {
        kind: 'sentinel',
        x: 173.56,
        z: -23.34,
        guards: 1,
      },
      {
        kind: 'sentinel',
        x: 142.44,
        z: -213.84,
        guards: 2,
      },
      {
        kind: 'sentinel',
        x: 161.53,
        z: -155.06,
        guards: 3,
      },
      {
        kind: 'sentinel',
        x: -206.59,
        z: 80.18,
        guards: 4,
      },
      {
        kind: 'drone',
        x: -1.7,
        z: -125.63,
        guards: 5,
      },
      {
        kind: 'interceptor',
        x: 31.82,
        z: 35.34,
        y: 494.2,
      },
      {
        kind: 'interceptor',
        x: 11.68,
        z: 57.73,
        y: 324.11,
      },
    ],
  },
  tempestas: {
    landingDir: [-0.06, -0.13, -0.44],
    minerals: [
      {
        type: 'buried',
        x: -128.49,
        z: -68.62,
      },
      {
        type: 'surface',
        x: -251.01,
        z: -108.66,
      },
      {
        type: 'surface',
        x: 162.03,
        z: 220.32,
      },
      {
        type: 'carried',
        x: -250.06,
        z: 55.24,
      },
      {
        type: 'carried',
        x: -201.51,
        z: -79.28,
      },
    ],
    items: [],
    aliens: [
      {
        kind: 'carrier',
        x: -250.06,
        z: 55.24,
        holds: 3,
      },
      {
        kind: 'carrier',
        x: -201.51,
        z: -79.28,
        holds: 4,
      },
      {
        kind: 'sentinel',
        x: 127.87,
        z: 168.24,
        relic: true,
      },
      {
        kind: 'sentinel',
        x: -133.22,
        z: -73.15,
        guards: 0,
      },
      {
        kind: 'sentinel',
        x: -245.03,
        z: -115.13,
        guards: 1,
      },
      {
        kind: 'sentinel',
        x: 150.28,
        z: 213.84,
        guards: 2,
      },
      {
        kind: 'drone',
        x: -250.06,
        z: 55.24,
        guards: 3,
      },
      {
        kind: 'drone',
        x: -201.51,
        z: -79.28,
        guards: 4,
      },
      {
        kind: 'drone',
        x: -128.49,
        z: -68.62,
        guards: 0,
      },
      {
        kind: 'interceptor',
        x: -1.16,
        z: -0.95,
        y: 406.72,
      },
      {
        kind: 'interceptor',
        x: 3.64,
        z: 3.87,
        y: 532.87,
      },
    ],
  },
  scoria: {
    landingDir: [0, -0.11, 0.2],
    minerals: [
      {
        type: 'buried',
        x: -10.26,
        z: 217.94,
      },
      {
        type: 'surface',
        x: -31.19,
        z: 130.58,
      },
      {
        type: 'surface',
        x: 193.68,
        z: -31.08,
      },
      {
        type: 'carried',
        x: 74.23,
        z: -127.67,
      },
      {
        type: 'carried',
        x: 228.7,
        z: -143.18,
      },
    ],
    items: [],
    aliens: [
      {
        kind: 'carrier',
        x: 74.23,
        z: -127.67,
        holds: 3,
      },
      {
        kind: 'carrier',
        x: 228.7,
        z: -143.18,
        holds: 4,
      },
      {
        kind: 'drone',
        x: -49.53,
        z: -207.98,
        relic: true,
      },
      {
        kind: 'sentinel',
        x: 3.94,
        z: 215,
        guards: 0,
      },
      {
        kind: 'sentinel',
        x: -37.67,
        z: 127.03,
        guards: 1,
      },
      {
        kind: 'sentinel',
        x: 190.92,
        z: -24.09,
        guards: 2,
      },
      {
        kind: 'sentinel',
        x: 79.54,
        z: -122.47,
        guards: 3,
      },
      {
        kind: 'drone',
        x: 228.7,
        z: -143.18,
        guards: 4,
      },
      {
        kind: 'drone',
        x: -10.26,
        z: 217.94,
        guards: 0,
      },
      {
        kind: 'interceptor',
        x: -5.84,
        z: -8.35,
        y: 482.96,
      },
      {
        kind: 'interceptor',
        x: -1.23,
        z: -37.96,
        y: 408.55,
      },
      {
        kind: 'interceptor',
        x: -6.03,
        z: 35.52,
        y: 253.89,
      },
    ],
  },
  mordrax: {
    landingDir: [-0.1, 0.19, -0.03],
    minerals: [
      {
        type: 'underwater',
        x: 72.12,
        z: -291.68,
      },
      {
        type: 'buried',
        x: 254.17,
        z: -152.05,
      },
      {
        type: 'surface',
        x: -190.49,
        z: -83.99,
      },
      {
        type: 'surface',
        x: 112.26,
        z: 137.89,
      },
      {
        type: 'carried',
        x: -132.46,
        z: 59.38,
      },
      {
        type: 'carried',
        x: 141,
        z: 217.65,
      },
    ],
    items: [],
    aliens: [
      {
        kind: 'carrier',
        x: -132.46,
        z: 59.38,
        holds: 4,
      },
      {
        kind: 'carrier',
        x: 141,
        z: 217.65,
        holds: 5,
      },
      {
        kind: 'sentinel',
        x: 192.43,
        z: 114.54,
        relic: true,
      },
      {
        kind: 'sentinel',
        x: 74.18,
        z: -278.72,
        guards: 0,
      },
      {
        kind: 'sentinel',
        x: 261.34,
        z: -144.27,
        guards: 1,
      },
      {
        kind: 'sentinel',
        x: -183.07,
        z: -79.83,
        guards: 2,
      },
      {
        kind: 'sentinel',
        x: 121.31,
        z: 129.22,
        guards: 3,
      },
      {
        kind: 'drone',
        x: -132.46,
        z: 59.38,
        guards: 4,
      },
      {
        kind: 'drone',
        x: 141,
        z: 217.65,
        guards: 5,
      },
      {
        kind: 'drone',
        x: 72.12,
        z: -291.68,
        guards: 0,
      },
      {
        kind: 'interceptor',
        x: 26.24,
        z: 13.29,
        y: 457.5,
      },
      {
        kind: 'interceptor',
        x: -57.12,
        z: -10.57,
        y: 305.75,
      },
      {
        kind: 'interceptor',
        x: -58.5,
        z: -9.13,
        y: 376.52,
      },
    ],
  },
  xaugor: {
    landingDir: [0.09, 0.1, 0],
    minerals: [
      {
        type: 'underwater',
        x: -107.31,
        z: -160.7,
      },
      {
        type: 'buried',
        x: 216.44,
        z: -199.43,
      },
      {
        type: 'surface',
        x: -108.5,
        z: 149.59,
      },
      {
        type: 'surface',
        x: 249.53,
        z: -78.16,
      },
      {
        type: 'carried',
        x: 55.37,
        z: 140.68,
      },
      {
        type: 'carried',
        x: 210.9,
        z: -74.56,
      },
    ],
    items: [],
    aliens: [
      {
        kind: 'carrier',
        x: 55.37,
        z: 140.68,
        holds: 4,
      },
      {
        kind: 'carrier',
        x: 210.9,
        z: -74.56,
        holds: 5,
      },
      {
        kind: 'sentinel',
        x: 222.13,
        z: -190.85,
        guards: 1,
      },
      {
        kind: 'sentinel',
        x: -112.53,
        z: 156.34,
        guards: 2,
      },
      {
        kind: 'sentinel',
        x: 243.04,
        z: -76.04,
        guards: 3,
      },
      {
        kind: 'sentinel',
        x: 61.43,
        z: 141.28,
        guards: 4,
      },
      {
        kind: 'sentinel',
        x: 219.2,
        z: -69.65,
        guards: 5,
      },
      {
        kind: 'drone',
        x: -107.31,
        z: -160.7,
        guards: 0,
      },
      {
        kind: 'drone',
        x: 216.44,
        z: -199.43,
        guards: 1,
      },
      {
        kind: 'drone',
        x: -108.5,
        z: 149.59,
        guards: 2,
      },
      {
        kind: 'interceptor',
        x: 1.7,
        z: 41.74,
        y: 432.29,
      },
      {
        kind: 'interceptor',
        x: 55.67,
        z: -9.04,
        y: 500.04,
      },
      {
        kind: 'interceptor',
        x: 44.23,
        z: 34.2,
        y: 311.58,
      },
    ],
  },
};

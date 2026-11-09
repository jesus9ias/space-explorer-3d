import type { SiteType } from '../types';

export interface BakedLevel {
  landingDir: [number, number, number];
  minerals: { type: SiteType; x: number; z: number }[];
  items: { x: number; z: number }[];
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
    ],
    items: [],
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
    ],
    items: [],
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
    ],
    items: [],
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
    ],
    items: [],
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
    ],
    items: [],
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
    ],
    items: [],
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
    ],
    items: [],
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
    ],
    items: [],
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
    ],
    items: [],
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
    ],
    items: [],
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
    ],
    items: [],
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
    ],
    items: [],
  },
};

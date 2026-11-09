const PATHS = {
  storage: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
  leaderboard: 'M5 20v-9h4v9M10 20V4h4v16M15 20v-6h4v6',
  achievements: 'M12 3l7 2.6v5.6c0 4.6-3 7.9-7 9.8-4-1.9-7-5.2-7-9.8V5.6zM8.8 12l2.4 2.4 4.2-4.6',
  replay: 'M4 12a8 8 0 1 0 2.8-6.1M4 4v5h5',
  settings:
    'M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  missions: 'M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M3 15.5c-.8-1.6 3.4-5 9-6.6 5.4-1.6 9-1.2 9.2.2',
  distance: 'M4 12h16M16 8l4 4-4 4M4 8v8',
  gravity: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  play: 'M8 5.5l11 6.5-11 6.5z',
  info: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v5.5M12 7.8v.2',
  gem: 'M7 4h10l3.5 5L12 20 3.5 9zM3.5 9h17M9.5 4L8 9l4 11 4-11-1.5-5',
  tool: 'M14.7 6.3a4 4 0 0 0-5 5L3 18l3 3 6.7-6.7a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  keyboard: 'M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M8 14h8',
  exit: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
  check: 'M5 12.5l4.5 4.5L19 7',
  cross: 'M6 6l12 12M18 6L6 18',
  next: 'M9 6l6 6-6 6',
  back: 'M15 6l-6 6 6 6',
  light:
    'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4',
  dark: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  surface: 'M3 18h18M7 18l3-7 3 4 2-3 3 6',
  underwater: 'M3 10c2.5-3 4.5 3 7 0s4.5 3 7 0M3 16c2.5-3 4.5 3 7 0s4.5 3 7 0',
  buried: 'M3 8h18M6 12h12M9 16h6M12 19v.01',
  carried: 'M8 4h8l3 5-7 11-7-11zM5 9h14M12 9v11',
  relic: 'M12 3l7 9-7 9-7-9zM12 3v18M5 12h14M9 8h6M9 16h6',
  chip: 'M7 7h10v10H7zM10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3',
  fuel: 'M12 3.5s6 6.2 6 10.5a6 6 0 0 1-12 0c0-4.3 6-10.5 6-10.5zM9.5 15.5h5',
  battery: 'M3 8h16v8H3zM19 11h2v2h-2M7 11v2M11 11v2',
  laser: 'M4 20l9-9M15 4v4M20 9h-4M18.5 5.5l-2 2',
  radar: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M8 12a4 4 0 0 0 4 4M12 12l5-5',
  hull: 'M4 5h16v6c0 5-4 8-8 9-4-1-8-4-8-9zM4 11h16M12 5v15',
  shield: 'M12 3l7 2.6v5.6c0 4.6-3 7.9-7 9.8-4-1.9-7-5.2-7-9.8V5.6z',
  flight: 'M3 12l18-8-7 17-3-7z',
} as const;

export type IconName = keyof typeof PATHS;

export const ICON_NAMES = Object.keys(PATHS) as IconName[];

const FILLED: readonly IconName[] = ['play'];

/** A stroke icon on a 24 px grid. It adds nothing to the name of what holds it. */
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className={FILLED.includes(name) ? 'icon icon--filled' : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

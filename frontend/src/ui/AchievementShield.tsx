import { useId } from 'react';
import { achievementTier, type AchievementId, type AchievementTier } from '../content/achievements';

const GLYPHS: Record<AchievementId, string> = {
  first_steps: 'M6 21V4M6 5h11l-2.5 3.5L17 12H6',
  feather: 'M20 4C12 4 6 9 6 17v3M6 17c8 0 14-5 14-13M6 20l8-8',
  no_scratch: 'M4.5 12.5l5 5L19.5 7',
  three_stars: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
  all_stars:
    'M5 17l5-7 4 4 5-8M3.6 17a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0M8.6 10a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0M12.6 14a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0M17.6 6a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0',
  fumes: 'M12 3.5s6 6.2 6 10.5a6 6 0 0 1-12 0c0-4.3 6-10.5 6-10.5zM9.5 15.5h5',
  prospector_a: 'M7 4h10l3.5 5L12 20 3.5 9zM3.5 9h17M9.5 4L8 9l4 11 4-11-1.5-5',
  one_shot:
    'M4.5 12a7.5 7.5 0 1 0 15.0 0a7.5 7.5 0 1 0 -15.0 0M9.5 12a2.5 2.5 0 1 0 5.0 0a2.5 2.5 0 1 0 -5.0 0M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22',
  diver:
    'M3 10c2.5-3 4.5 3 7 0s4.5 3 7 0M3 16c2.5-3 4.5 3 7 0s4.5 3 7 0M16.4 5.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0',
  dodger: 'M4 19l5-9 4 5 7-11M16 4h4v4',
  boost: 'M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z',
  collector:
    'M4 5h4.5v4.5H4zM10 5h4.5v4.5H10zM16 5h4v4.5h-4zM4 13h4.5v4.5H4zM10 13h4.5v4.5H10zM16 13h4v4.5h-4z',
  full_bay:
    'M3.5 5h3.4v3.4H3.5zM8 5h3.4v3.4H8zM12.5 5h3.4v3.4H12.5zM17 5h3.4v3.4H17zM3.5 10h3.4v3.4H3.5zM8 10h3.4v3.4H8zM12.5 10h3.4v3.4H12.5zM17 10h3.4v3.4H17zM3.5 15h3.4v3.4H3.5zM8 15h3.4v3.4H8zM12.5 15h3.4v3.4H12.5zM17 15h3.4v3.4H17z',
  returning: 'M20 12a8 8 0 1 1-2.8-6.1M20 4v5h-5',
  no_modules: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  hopper: 'M3 19c2-7 4-7 6 0M9 19c2-9 5-9 7 0M16 19c1-5 3-5 5 0',
  boom: 'M12 3v5M12 16v5M3 12h5M16 12h5M5.6 5.6l3.5 3.5M14.9 14.9l3.5 3.5M18.4 5.6l-3.5 3.5M9.1 14.9l-3.5 3.5',
  last_world: 'M7 12a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M2.5 13.5c0-2.3 4.3-4.6 9.5-5s9.5.5 9.5 2.8',
  beyond: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M12 12h.01',
  xaugork_hunter: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 12a6 6 0 1 0 12 0a6 6 0 1 0 -12 0',
  clean_sweep: 'M15 3l-4.5 10M6 13h8l2 8H4zM8 17v4M12 17v4',
  pacifist: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M12 4v16M12 12l-5.6 5.6M12 12l5.6 5.6',
  lightning_rod: 'M9 3v18M5 21h8M17 4l-3 5h4l-3 5',
  relic_hunter: 'M12 3l7 9-7 9-7-9zM9.5 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0',
  all_stars_2:
    'M7 3.5l1.5 3 3.3.5-2.4 2.3.6 3.2L7 11l-3 1.5.6-3.2-2.4-2.3 3.3-.5zM17 10.5l1.5 3 3.3.5-2.4 2.3.6 3.2-3-1.5-3 1.5.6-3.2-2.4-2.3 3.3-.5z',
  full_bay_2:
    'M3.5 4h4v4h-4zM10 4h4v4h-4zM16.5 4h4v4h-4zM3.5 10h4v4h-4zM10 10h4v4h-4zM16.5 10h4v4h-4zM3.5 16h4v4h-4zM10 16h4v4h-4zM16.5 16h4v4h-4z',
  warlord: 'M3.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0M10.5 12h10M17 12v3M20.5 12v2.5',
};

const METALS: Record<
  AchievementTier,
  { light: string; mid: string; dark: string; chevrons: number }
> = {
  bronze: { light: '#f8cfa6', mid: '#d08a52', dark: '#7a431c', chevrons: 1 },
  silver: { light: '#f5f8ff', mid: '#b5bdd6', dark: '#6b738f', chevrons: 2 },
  gold: { light: '#ffeba8', mid: '#f2b632', dark: '#946304', chevrons: 3 },
};

const RIM = 'M48 3L90 15V55C90 82 72 100 48 109 24 100 6 82 6 55V15z';
const FACE = 'M48 11L82 21V54C82 77 67 92 48 100 29 92 14 77 14 54V21z';
const GLOSS = 'M48 11L82 21V40C70 36 58 34 48 34 38 34 26 36 14 40V21z';
const LOCK = 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3';
const GLYPH_TRANSFORM = 'translate(48 50) scale(1.25) translate(-12 -12)';
const CHEVRON_STEP = 5;
const VIEW_WIDTH = 96;
const VIEW_HEIGHT = 112;

interface AchievementShieldProps {
  id: AchievementId;
  state: 'earned' | 'locked' | 'hidden';
  size: number;
}

/** Decoration: the list item that holds it says its name and its state in words. */
export function AchievementShield({ id, state, size }: AchievementShieldProps) {
  // A url(#id) cannot read every character that useId produces.
  const unique = useId().replace(/[^a-zA-Z0-9]/g, '');
  const tier = achievementTier(id);
  const metal = METALS[tier];
  const svg = {
    className: `shield shield--${state}`,
    width: size,
    height: Math.round((size * VIEW_HEIGHT) / VIEW_WIDTH),
    viewBox: `0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`,
    'aria-hidden': true,
  };

  if (state !== 'earned') {
    return (
      <svg {...svg}>
        <path className="shield__frame" d={RIM} />
        <path className="shield__inside" d={FACE} />
        {state === 'locked' ? (
          <g className="shield__glyph" transform={GLYPH_TRANSFORM}>
            <path d={GLYPHS[id]} />
          </g>
        ) : (
          <text className="shield__unknown" x="48" y="64" textAnchor="middle">
            ?
          </text>
        )}
        <g className="shield__lock" transform="translate(40 80) scale(.67)">
          <path d={LOCK} />
        </g>
      </svg>
    );
  }

  // The chevrons stack upward, and stay centered however many there are.
  const lift = ((metal.chevrons - 1) * CHEVRON_STEP) / 2;
  return (
    <svg {...svg} data-tier={tier}>
      <defs>
        <linearGradient id={`${unique}rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal.light} />
          <stop offset=".5" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.dark} />
        </linearGradient>
        <linearGradient id={`${unique}face`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a3270" />
          <stop offset="1" stopColor="#0e1230" />
        </linearGradient>
      </defs>
      <path d={RIM} fill={`url(#${unique}rim)`} />
      <path d={FACE} fill={`url(#${unique}face)`} />
      <path d={GLOSS} fill="#fff" opacity=".08" />
      <g className="shield__glyph" stroke={metal.light} transform={GLYPH_TRANSFORM}>
        <path d={GLYPHS[id]} />
      </g>
      <g className="shield__chevrons" stroke={metal.mid} transform={`translate(0 ${-lift})`}>
        {Array.from({ length: metal.chevrons }, (_, index) => (
          <path
            key={index}
            className="shield__chevron"
            d={`M41 ${83 + index * CHEVRON_STEP}l7-4 7 4`}
          />
        ))}
      </g>
    </svg>
  );
}

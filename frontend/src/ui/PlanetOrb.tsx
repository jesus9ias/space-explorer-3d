import { useId, type ReactNode } from 'react';
import type { WorldType } from '../content/types';

interface WorldArt {
  /** Lit side, middle and shaded side. */
  stops: readonly [string, string, string];
  halo: string;
  details: ReactNode;
}

const WORLD_ART: Record<WorldType, WorldArt> = {
  verdant: {
    stops: ['#d4f7b0', '#4daa6e', '#0f3a2c'],
    halo: '#9be7b0',
    details: (
      <>
        <ellipse cx="38" cy="42" rx="14" ry="9" fill="#2e8b57" opacity=".6" />
        <ellipse cx="63" cy="63" rx="16" ry="10" fill="#2e8b57" opacity=".55" />
        <ellipse cx="56" cy="32" rx="18" ry="3" fill="#fff" opacity=".35" />
      </>
    ),
  },
  volcanic: {
    stops: ['#ffc08a', '#c9482a', '#2a0d0a'],
    halo: '#ff9a5c',
    details: (
      <>
        <path
          d="M28 56L41 50 47 61 62 52 71 60"
          fill="none"
          stroke="#ffd27a"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <ellipse cx="62" cy="36" rx="12" ry="7" fill="#2a0d0a" opacity=".35" />
      </>
    ),
  },
  frozen: {
    stops: ['#f4fbff', '#8fc3e8', '#24476b'],
    halo: '#b9e3ff',
    details: (
      <>
        <ellipse cx="50" cy="28" rx="30" ry="6" fill="#fff" opacity=".4" />
        <ellipse cx="50" cy="66" rx="34" ry="5" fill="#fff" opacity=".28" />
        <ellipse cx="50" cy="16" rx="20" ry="7" fill="#fff" opacity=".55" />
      </>
    ),
  },
  desert: {
    stops: ['#f8dda3', '#d0914a', '#5a3416'],
    halo: '#f2c879',
    details: (
      <>
        <path
          d="M12 38q20-8 40 0t38-4"
          fill="none"
          stroke="#8a5a2b"
          strokeWidth="3"
          opacity=".35"
        />
        <path d="M10 58q22-9 44 0t36-3" fill="none" stroke="#8a5a2b" strokeWidth="3" opacity=".3" />
      </>
    ),
  },
  oceanic: {
    stops: ['#a8e2ff', '#2a78c4', '#0b2547'],
    halo: '#7cc8ff',
    details: (
      <>
        <ellipse cx="40" cy="44" rx="12" ry="8" fill="#e6d8a6" opacity=".6" />
        <ellipse cx="64" cy="62" rx="9" ry="6" fill="#e6d8a6" opacity=".5" />
        <ellipse cx="55" cy="30" rx="20" ry="3" fill="#fff" opacity=".4" />
      </>
    ),
  },
  barren: {
    stops: ['#dddad3', '#8b8577', '#2b2a2f'],
    halo: '#c9c5bb',
    details: (
      <g fill="rgb(0 0 0 / 18%)" stroke="rgb(255 255 255 / 22%)">
        <circle cx="38" cy="40" r="9" />
        <circle cx="62" cy="58" r="12" />
        <circle cx="55" cy="30" r="5" />
        <circle cx="34" cy="64" r="5" />
      </g>
    ),
  },
  toxic: {
    stops: ['#ddf58f', '#8ba82a', '#2c3a0f'],
    halo: '#c6e85a',
    details: (
      <>
        <ellipse cx="46" cy="40" rx="22" ry="6" fill="#e9ff7a" opacity=".35" />
        <ellipse cx="54" cy="62" rx="26" ry="5" fill="#2c3a0f" opacity=".3" />
        <circle cx="64" cy="44" r="4" fill="#f4ffb0" opacity=".5" />
      </>
    ),
  },
  crystalline: {
    stops: ['#ede0ff', '#9c7be0', '#2d1b59'],
    halo: '#c9b0ff',
    details: (
      <>
        <path d="M50 14L63 42 50 70 37 42z" fill="#fff" opacity=".28" />
        <path d="M26 56l14-12 8 20z" fill="#fff" opacity=".2" />
        <path d="M62 70l12-14 6 14z" fill="#2d1b59" opacity=".3" />
      </>
    ),
  },
  storm: {
    stops: ['#d0d9ee', '#6c7fb0', '#1b2142'],
    halo: '#a9b9e6',
    details: (
      <>
        <ellipse cx="50" cy="30" rx="34" ry="5" fill="#fff" opacity=".28" />
        <ellipse cx="50" cy="48" rx="38" ry="6" fill="#1b2142" opacity=".35" />
        <ellipse cx="50" cy="66" rx="34" ry="5" fill="#fff" opacity=".22" />
        <ellipse cx="60" cy="48" rx="8" ry="5" fill="#e9eeff" opacity=".55" />
      </>
    ),
  },
  metallic: {
    stops: ['#e8ecf3', '#8a93a6', '#2a2f3c'],
    halo: '#c5ccda',
    details: (
      <>
        <path
          d="M8 40h84M8 62h84M40 8v84M64 8v84"
          stroke="rgb(255 255 255 / 32%)"
          strokeWidth="1.2"
        />
        <g fill="rgb(255 255 255 / 40%)">
          <circle cx="40" cy="40" r="1.6" />
          <circle cx="64" cy="40" r="1.6" />
          <circle cx="40" cy="62" r="1.6" />
          <circle cx="64" cy="62" r="1.6" />
        </g>
      </>
    ),
  },
};

const LOCK_PATH = 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3';

interface PlanetOrbProps {
  /** Optional, so that an orb with no world still draws a plain planet. */
  worldType?: WorldType | undefined;
  locked?: boolean;
  size: number;
}

/** Decoration, so it never adds to what a screen reader hears. */
export function PlanetOrb({ worldType, locked = false, size }: PlanetOrbProps) {
  // A url(#id) cannot read every character that useId produces.
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const art = locked || !worldType ? null : WORLD_ART[worldType];
  const classes = art ? 'planet-orb' : 'planet-orb planet-orb--locked';

  return (
    <svg
      className={classes}
      data-world={art ? worldType : undefined}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${id}body`} cx="34%" cy="30%" r="80%">
          <stop offset="0" className="planet-orb__stop-1" stopColor={art?.stops[0]} />
          <stop offset=".55" className="planet-orb__stop-2" stopColor={art?.stops[1]} />
          <stop offset="1" className="planet-orb__stop-3" stopColor={art?.stops[2]} />
        </radialGradient>
        <radialGradient id={`${id}shade`} cx="32%" cy="28%" r="85%">
          <stop offset=".5" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".5" />
        </radialGradient>
        <clipPath id={`${id}clip`}>
          <circle cx="50" cy="50" r="40" />
        </clipPath>
      </defs>
      {art && (
        <>
          <circle cx="50" cy="50" r="47" fill={art.halo} opacity=".14" />
          <circle
            cx="50"
            cy="50"
            r="43.5"
            fill="none"
            stroke={art.halo}
            strokeWidth="1.2"
            opacity=".45"
          />
        </>
      )}
      <circle cx="50" cy="50" r="40" fill={`url(#${id}body)`} />
      {art && <g clipPath={`url(#${id}clip)`}>{art.details}</g>}
      <circle cx="50" cy="50" r="40" fill={`url(#${id}shade)`} />
      {locked && (
        <g className="planet-orb__lock" transform="translate(35 35) scale(1.25)">
          <path d={LOCK_PATH} />
        </g>
      )}
    </svg>
  );
}

import { StarField } from './StarField';
import { cityWindows, type Building } from './timeline';

const CITY_STAR_COUNT = 36;
const CITY_STAR_SEED = 4;

const BUILDINGS: readonly Building[] = [
  { x: 2, w: 9, h: 26 },
  { x: 12, w: 7, h: 40 },
  { x: 20, w: 10, h: 33 },
  { x: 31, w: 6, h: 52 },
  { x: 38, w: 9, h: 44 },
  { x: 48, w: 7, h: 62 },
  { x: 56, w: 10, h: 38 },
  { x: 67, w: 6, h: 50 },
  { x: 74, w: 9, h: 30 },
  { x: 84, w: 7, h: 46 },
  { x: 92, w: 8, h: 34 },
];

/** Paragraphs 1 and 2: a skyline as dusk falls to night, in the energy crisis. */
export function CityScene() {
  return (
    <svg
      className="intro-scene__svg intro-city"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="intro-city-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b2c58" />
          <stop offset="0.5" stopColor="#7a4f77" />
          <stop offset="0.78" stopColor="#c77a52" />
          <stop offset="1" stopColor="#e0a25e" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="100" height="100" fill="url(#intro-city-dusk)" />
      <rect className="intro-city__night" x="0" y="0" width="100" height="100" />
      <circle className="intro-city__sun" cx="50" cy="70" r="8" />
      <g className="intro-city__stars">
        <StarField count={CITY_STAR_COUNT} seed={CITY_STAR_SEED} />
      </g>

      <g className="intro-city__skyline">
        {BUILDINGS.map((building, i) => (
          <g key={i}>
            <rect
              className="intro-city__building"
              x={building.x}
              y={100 - building.h}
              width={building.w}
              height={building.h}
            />
            {cityWindows(building, i).map((window, j) => (
              <rect
                key={j}
                className={
                  window.dim ? 'intro-city__window intro-city__window--dim' : 'intro-city__window'
                }
                x={window.x}
                y={window.y}
                width="1.4"
                height="1.4"
                style={window.dim ? { animationDelay: `${window.delay}s` } : undefined}
              />
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
}

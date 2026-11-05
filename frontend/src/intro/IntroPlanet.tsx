const LAND_OUTLINE: readonly (readonly [number, number])[] = [
  [0.9, -0.3],
  [0.5, -0.95],
  [-0.15, -0.7],
  [-0.85, -0.25],
  [-0.6, 0.55],
  [0.1, 0.85],
  [0.75, 0.45],
];

/** A rough continent centred at (cx + ox * r, cy + oy * r). */
function landPath(cx: number, cy: number, r: number, ox: number, oy: number, s: number): string {
  const bx = cx + ox * r;
  const by = cy + oy * r;
  const br = s * r;
  const points = LAND_OUTLINE.map(
    ([px, py], i) =>
      `${i === 0 ? 'M' : 'L'} ${(bx + px * br).toFixed(1)} ${(by + py * br).toFixed(1)}`,
  );
  return `${points.join(' ')} Z`;
}

interface IntroPlanetProps {
  id: string;
  cx: number;
  cy: number;
  r: number;
  kind: 'earth' | 'rock' | 'gas';
}

/** A planet with relief and a soft terminator shadow, clipped to its disc. */
export function IntroPlanet({ id, cx, cy, r, kind }: IntroPlanetProps) {
  const clip = `intro-clip-${id}`;
  return (
    <g className="intro-planet">
      {kind === 'earth' && <circle className="intro-planet__glow" cx={cx} cy={cy} r={r * 1.1} />}
      <clipPath id={clip}>
        <circle cx={cx} cy={cy} r={r} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <circle
          className={`intro-planet__base intro-planet__base--${kind}`}
          cx={cx}
          cy={cy}
          r={r}
        />

        {kind === 'earth' && (
          <>
            <path className="intro-planet__land" d={landPath(cx, cy, r, -0.25, -0.15, 0.55)} />
            <path className="intro-planet__land" d={landPath(cx, cy, r, 0.4, 0.35, 0.4)} />
            <path className="intro-planet__land" d={landPath(cx, cy, r, -0.45, 0.5, 0.28)} />
          </>
        )}

        {kind === 'rock' && (
          <>
            <circle
              className="intro-planet__crater"
              cx={cx - r * 0.3}
              cy={cy - r * 0.2}
              r={r * 0.22}
            />
            <circle
              className="intro-planet__crater"
              cx={cx + r * 0.35}
              cy={cy + r * 0.28}
              r={r * 0.16}
            />
            <circle
              className="intro-planet__crater"
              cx={cx + r * 0.12}
              cy={cy - r * 0.45}
              r={r * 0.12}
            />
            <circle
              className="intro-planet__crater"
              cx={cx - r * 0.5}
              cy={cy + r * 0.35}
              r={r * 0.1}
            />
          </>
        )}

        {kind === 'gas' && (
          <>
            <ellipse
              className="intro-planet__band"
              cx={cx}
              cy={cy - r * 0.4}
              rx={r}
              ry={r * 0.16}
            />
            <ellipse
              className="intro-planet__band intro-planet__band--dark"
              cx={cx}
              cy={cy - r * 0.05}
              rx={r}
              ry={r * 0.12}
            />
            <ellipse className="intro-planet__band" cx={cx} cy={cy + r * 0.3} rx={r} ry={r * 0.2} />
            <ellipse
              className="intro-planet__band intro-planet__band--dark"
              cx={cx}
              cy={cy + r * 0.62}
              rx={r}
              ry={r * 0.12}
            />
          </>
        )}

        <circle className="intro-planet__shadow" cx={cx + r * 0.42} cy={cy + r * 0.32} r={r} />
      </g>
    </g>
  );
}

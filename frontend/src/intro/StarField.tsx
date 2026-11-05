import { makeStars } from './timeline';

/** Two layers that drift at different rates. The twinkle is on each star. */
export function StarField({ count, seed }: { count: number; seed?: number }) {
  const stars = makeStars(count, seed);
  const layer = (index: number) =>
    stars
      .filter((star) => star.layer === index)
      .map((star, i) => (
        <circle
          key={i}
          className="intro-star"
          cx={star.x}
          cy={star.y}
          r={star.r}
          style={{ animationDelay: `${star.delay}s` }}
        />
      ));
  return (
    <>
      <g className="intro-stars intro-stars--far">{layer(0)}</g>
      <g className="intro-stars intro-stars--near">{layer(1)}</g>
    </>
  );
}

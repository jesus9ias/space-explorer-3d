/**
 * The explorer ship: a rounded rocket with a porthole, side pods and splayed fins. No exhaust
 * flame, because there is nothing to burn in space. Scenes place it through a wrapping element.
 */
export function IntroShip() {
  return (
    <g className="intro-ship">
      <path
        className="intro-ship__fin"
        d="M -10 26 C -18 32 -25 40 -26 48 C -18 46 -11 42 -6 35 Z"
      />
      <path className="intro-ship__fin" d="M 10 26 C 18 32 25 40 26 48 C 18 46 11 42 6 35 Z" />

      <ellipse className="intro-ship__pod" cx="-23" cy="9" rx="5.5" ry="10" />
      <ellipse className="intro-ship__pod" cx="23" cy="9" rx="5.5" ry="10" />

      <path
        className="intro-ship__body"
        d="M 0 -44 C 15 -44 25 -22 22 -5 C 21 9 18 23 12 33 C 8 38 4 41 0 41 C -4 41 -8 38 -12 33 C -18 23 -21 9 -22 -5 C -25 -22 -15 -44 0 -44 Z"
      />

      <circle className="intro-ship__ring" cx="0" cy="-6" r="13" />
      <circle className="intro-ship__glass" cx="0" cy="-6" r="9" />
      <circle className="intro-ship__glass-hi" cx="-3" cy="-9" r="4" />
      <circle className="intro-ship__glint" cx="4" cy="-2" r="1.6" />
    </g>
  );
}

import { INTRO_STAR_COUNT } from '../content/intro';
import { IntroPlanet } from './IntroPlanet';
import { IntroShip } from './IntroShip';
import { StarField } from './StarField';

const STAR_SEED = 2;

/** Paragraphs 3 and 4: the ship leaves Earth, and drifts away into the stars. */
export function DepartureScene() {
  return (
    <svg className="intro-scene__svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      <StarField count={INTRO_STAR_COUNT} seed={STAR_SEED} />
      <IntroPlanet id="dep-earth" cx={4} cy={100} r={34} kind="earth" />
      <IntroPlanet id="dep-moon" cx={88} cy={12} r={9} kind="rock" />
      <g className="intro-depart-ship">
        <IntroShip />
      </g>
    </svg>
  );
}

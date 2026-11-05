import { INTRO_STAR_COUNT } from '../content/intro';
import { IntroPlanet } from './IntroPlanet';
import { IntroShip } from './IntroShip';
import { StarField } from './StarField';

const STAR_SEED = 5;

/** Paragraphs 5 and 6: the ship nears a new world, growing as it goes. */
export function ApproachScene() {
  return (
    <svg className="intro-scene__svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      <StarField count={INTRO_STAR_COUNT} seed={STAR_SEED} />
      <IntroPlanet id="app-world" cx={88} cy={30} r={20} kind="gas" />
      <g className="intro-approach-ship">
        <IntroShip />
      </g>
    </svg>
  );
}

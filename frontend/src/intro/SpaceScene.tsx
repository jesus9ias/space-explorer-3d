import { INTRO_STAR_COUNT } from '../content/intro';
import { IntroPlanet } from './IntroPlanet';
import { StarField } from './StarField';

/** The cosmos of the start screen. */
export function SpaceScene() {
  return (
    <svg className="intro-scene__svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      <StarField count={INTRO_STAR_COUNT} />
      <IntroPlanet id="sp-earth" cx={20} cy={30} r={12} kind="earth" />
      <IntroPlanet id="sp-rock" cx={80} cy={20} r={8} kind="rock" />
      <IntroPlanet id="sp-gas" cx={74} cy={78} r={16} kind="gas" />
      <IntroPlanet id="sp-moon" cx={44} cy={62} r={4} kind="rock" />
    </svg>
  );
}

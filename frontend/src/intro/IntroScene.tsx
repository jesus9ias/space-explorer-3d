import { useEffect, useState } from 'react';
import { INTRO_SCENE_FADE_MS, type IntroSceneKey } from '../content/intro';
import { ApproachScene } from './ApproachScene';
import { CityScene } from './CityScene';
import { DepartureScene } from './DepartureScene';
import { SpaceScene } from './SpaceScene';
import { activeSceneKey } from './timeline';

const SCENES: Record<IntroSceneKey, () => React.JSX.Element> = {
  space: SpaceScene,
  city: CityScene,
  departure: DepartureScene,
  approach: ApproachScene,
};

function Scene({ name }: { name: IntroSceneKey }) {
  const Drawn = SCENES[name];
  return <Drawn />;
}

/** Cross-fades between scenes as the story moves on. @param paragraph null on the start screen. */
export function IntroScene({ paragraph }: { paragraph: number | null }) {
  const key = activeSceneKey(paragraph);
  const [shown, setShown] = useState(key);
  const [outgoing, setOutgoing] = useState<IntroSceneKey | null>(null);

  // Adjusted during render, so that the new scene never paints a frame late.
  if (key !== shown) {
    setOutgoing(shown);
    setShown(key);
  }

  useEffect(() => {
    if (outgoing === null) return undefined;
    const timer = setTimeout(() => setOutgoing(null), INTRO_SCENE_FADE_MS);
    return () => clearTimeout(timer);
  }, [outgoing]);

  return (
    <div className="intro-scene" aria-hidden="true">
      {outgoing && (
        <div key={`${outgoing}-out`} className="intro-scene__layer intro-scene__layer--out">
          <Scene name={outgoing} />
        </div>
      )}
      <div
        key={`${shown}-in`}
        className="intro-scene__layer intro-scene__layer--in"
        data-testid="intro-scene-active"
        data-scene={shown}
      >
        <Scene name={shown} />
      </div>
    </div>
  );
}

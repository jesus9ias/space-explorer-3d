interface ScreenEffectsProps {
  underwater: boolean;
  entryFading: boolean;
  damageCount: number;
}

export function ScreenEffects({ underwater, entryFading, damageCount }: ScreenEffectsProps) {
  return (
    <div className="screen-effects" aria-hidden="true">
      {underwater && <div className="tint" />}
      {entryFading && <div className="entry-fade" />}
      {/* A new key restarts the animation on every hit. */}
      {damageCount > 0 && <div key={damageCount} className="damage-flash" />}
    </div>
  );
}

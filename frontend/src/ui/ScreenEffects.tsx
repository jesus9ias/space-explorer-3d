interface ScreenEffectsProps {
  underwater: boolean;
  entryFading: boolean;
  damageCount: number;
  reducedFlash?: boolean;
}

export function ScreenEffects({
  underwater,
  entryFading,
  damageCount,
  reducedFlash = false,
}: ScreenEffectsProps) {
  const soft = (name: string) => (reducedFlash ? `${name} ${name}--soft` : name);
  return (
    <div className="screen-effects" aria-hidden="true">
      {underwater && <div className="tint" />}
      {entryFading && <div className={soft('entry-fade')} />}
      {/* A new key restarts the animation on every hit. */}
      {damageCount > 0 && <div key={damageCount} className={soft('damage-flash')} />}
    </div>
  );
}

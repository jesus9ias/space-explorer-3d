import type { PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { TouchAction } from './view-types';

interface TouchControlsProps {
  showBoost: boolean;
  showLaser: boolean;
  showRadar: boolean;
  /** Only on a mission with aliens (spec 18.11). */
  showFire?: boolean;
  onHold(action: TouchAction): void;
  onRelease(action: TouchAction): void;
  onPause(): void;
}

const PAD: readonly (readonly [TouchAction, string])[] = [
  ['up', '▲'],
  ['left', '◀'],
  ['right', '▶'],
  ['down', '▼'],
];

function HoldButton({
  action,
  glyph,
  onHold,
  onRelease,
}: {
  action: TouchAction;
  glyph?: string;
  onHold(action: TouchAction): void;
  onRelease(action: TouchAction): void;
}) {
  const { t } = useTranslation();
  const label = t(`touch.${action}`);
  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    // So that a thumb sliding off the button does not leave it held.
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The pointer has already gone.
    }
    onHold(action);
  };
  const release = () => onRelease(action);
  return (
    <button
      type="button"
      className={`touch-button touch-button--${action}`}
      data-silent="true"
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      {glyph ? <span aria-hidden="true">{glyph}</span> : label}
    </button>
  );
}

/** The on-screen controls. They only say what is held: the app treats it as the keyboard. */
export function TouchControls({
  showBoost,
  showLaser,
  showRadar,
  showFire = false,
  onHold,
  onRelease,
  onPause,
}: TouchControlsProps) {
  const { t } = useTranslation();
  const hold = { onHold, onRelease };
  return (
    <div className="touch-controls">
      <div className="touch-pad" role="group" aria-label={t('touch.pad')}>
        {PAD.map(([action, glyph]) => (
          <HoldButton key={action} action={action} glyph={glyph} {...hold} />
        ))}
      </div>
      <div className="touch-actions">
        <button
          type="button"
          className="touch-button touch-button--pause"
          data-silent="true"
          aria-label={t('touch.pause')}
          onClick={onPause}
        >
          {t('touch.pause')}
        </button>
        {showBoost && <HoldButton action="boost" {...hold} />}
        {showRadar && <HoldButton action="radar" {...hold} />}
        {showLaser && <HoldButton action="laser" {...hold} />}
        {showFire && <HoldButton action="fire" {...hold} />}
        <HoldButton action="thrust" {...hold} />
      </div>
    </div>
  );
}

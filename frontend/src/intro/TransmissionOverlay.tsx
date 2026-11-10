import { useTranslation } from 'react-i18next';
import { OUTRO_TYPE_MS_PER_CHARACTER } from '../content/cinematics';
import { SENDER_KEYS, type TransmissionLine } from '../content/transmissions';
import { typedText } from './timeline';

interface TransmissionOverlayProps {
  line: TransmissionLine;
  /** How long the line has been showing. */
  elapsedMs: number;
  /** Whether Skip may end it. Escape reaches the mission's own keys. */
  skippable: boolean;
  onContinue(): void;
  onSkip(): void;
}

/**
 * A transmission over the held mission, in the box of the ending (spec 18.5). The Xaugork
 * Empire's lines have a hostile style. It only draws.
 */
export function TransmissionOverlay({
  line,
  elapsedMs,
  skippable,
  onContinue,
  onSkip,
}: TransmissionOverlayProps) {
  const { t } = useTranslation();
  const sender = t(SENDER_KEYS[line.sender]);
  const text = t(line.key);
  const hostile = line.sender === 'xaugork';

  return (
    <div className="mission-transmission" role="dialog" aria-modal="true" aria-label={sender}>
      {skippable && (
        <button type="button" className="intro__skip" onClick={onSkip}>
          {t('transmission.skip')}
        </button>
      )}
      <section
        key={line.key}
        className={hostile ? 'transmission transmission--hostile' : 'transmission'}
        role="log"
        aria-live="polite"
      >
        <p className="transmission__sender">
          <span className="transmission__dot" aria-hidden="true" />
          {sender}
        </p>
        <p className="transmission__line">
          <span className="visually-hidden">{text}</span>
          <span aria-hidden="true" data-testid="transmission-typed">
            {typedText(text, elapsedMs, OUTRO_TYPE_MS_PER_CHARACTER)}
          </span>
        </p>
        <div className="transmission__actions">
          <button type="button" className="transmission__continue" autoFocus onClick={onContinue}>
            {t('transmission.continue')}
          </button>
        </div>
      </section>
    </div>
  );
}

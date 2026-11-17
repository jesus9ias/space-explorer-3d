import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FINAL_CREDITS_MS, OUTRO_TYPE_MS_PER_CHARACTER } from '../content/cinematics';
import type { CreditEntry } from '../content/credits';
import { CreditsRoll } from './CreditsRoll';
import type { FinalView } from './final-view';
import { IntroScene } from './IntroScene';
import { typedText } from './timeline';

interface FinalOverlayProps {
  view: FinalView;
  /** The number of the line this step types out, or none. */
  line: number | null;
  /** How long the current line has been showing. */
  elapsedMs: number;
  /** What to draw behind the text. It comes from the app, because intro may not import render. */
  backdrop?: ReactNode;
  credits: readonly CreditEntry[];
  /** A step with no shot, such as the last line and the title card, plays over black. */
  black?: boolean;
  onSkip(): void;
}

/** The victory, the way home, the credits over the city and the coda. It only draws (spec 8.2). */
export function FinalOverlay({
  view,
  line,
  elapsedMs,
  backdrop,
  credits,
  black = false,
  onSkip,
}: FinalOverlayProps) {
  const { t } = useTranslation();
  const text = line === null ? '' : t(`final.line${line}`);

  return (
    <div
      className="intro outro final"
      role="dialog"
      aria-modal="true"
      aria-label={t('outro.sender')}
      tabIndex={-1}
      data-exiting={view.exiting}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onSkip();
      }}
    >
      <IntroScene paragraph={null} />
      {backdrop}
      {black && <div className="outro__black" data-testid="outro-black" aria-hidden="true" />}

      <button type="button" className="intro__skip" autoFocus onClick={onSkip}>
        {t('intro.skip')}
      </button>

      {view.phase === 'credits' && (
        <CreditsRoll credits={credits} durationMs={FINAL_CREDITS_MS} overPicture />
      )}

      {view.phase === 'card' && (
        <p className="final-card" data-testid="final-card">
          {t('final.theEnd')}
        </p>
      )}

      {line !== null && (
        <section
          key={`${view.phase}-${view.step}`}
          className="transmission"
          role="log"
          aria-live="polite"
        >
          <p className="transmission__sender">
            <span className="transmission__dot" aria-hidden="true" />
            {t('outro.sender')}
          </p>
          <p className="transmission__line">
            <span className="visually-hidden" data-testid="final-line">
              {text}
            </span>
            <span aria-hidden="true" data-testid="final-typed">
              {typedText(text, elapsedMs, OUTRO_TYPE_MS_PER_CHARACTER)}
            </span>
          </p>
        </section>
      )}
    </div>
  );
}

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { OUTRO_TYPE_MS_PER_CHARACTER } from '../content/cinematics';
import { IntroScene } from './IntroScene';
import type { OutroView } from './outro-view';
import { typedText } from './timeline';

interface OutroOverlayProps {
  view: OutroView;
  /** How long the current line has been showing. */
  elapsedMs: number;
  /** What to draw behind the text. It comes from the app, because intro may not import render. */
  backdrop?: ReactNode;
  onSkip(): void;
}

/** The pause, the transmission and the last shot of the ending. It only draws. */
export function OutroOverlay({ view, elapsedMs, backdrop, onSkip }: OutroOverlayProps) {
  const { t } = useTranslation();
  const text = t(`outro.line${view.line + 1}`);

  return (
    <div
      className="intro outro"
      role="dialog"
      aria-modal="true"
      aria-label={t('outro.sender')}
      data-exiting={view.exiting}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onSkip();
      }}
    >
      <IntroScene paragraph={null} />
      {backdrop}

      <button type="button" className="intro__skip" autoFocus onClick={onSkip}>
        {t('intro.skip')}
      </button>

      {view.phase === 'approach' && (
        <section className="transmission">
          <p className="transmission__sender">
            <span className="transmission__dot" aria-hidden="true" />
            {t('intro.sender')}
          </p>
          <p className="transmission__line">{t('congratulations.body')}</p>
          <p className="transmission__line">{t('congratulations.story')}</p>
        </section>
      )}

      {view.phase === 'message' && (
        <section key={view.line} className="transmission" role="log" aria-live="polite">
          <p className="transmission__sender">
            <span className="transmission__dot" aria-hidden="true" />
            {t('outro.sender')}
          </p>
          <p className="transmission__line">
            <span className="visually-hidden" data-testid="outro-line">
              {text}
            </span>
            <span aria-hidden="true" data-testid="outro-typed">
              {typedText(text, elapsedMs, OUTRO_TYPE_MS_PER_CHARACTER)}
            </span>
          </p>
        </section>
      )}
    </div>
  );
}

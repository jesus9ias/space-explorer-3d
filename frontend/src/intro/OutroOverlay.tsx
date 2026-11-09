import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  OUTRO_CREDITS_MS,
  OUTRO_MONTAGE,
  OUTRO_TYPE_MS_PER_CHARACTER,
  type MontageCaption,
} from '../content/cinematics';
import type { CreditEntry } from '../content/credits';
import { IntroScene } from './IntroScene';
import type { OutroView } from './outro-view';
import { typedText } from './timeline';

interface OutroOverlayProps {
  view: OutroView;
  /** How long the current line has been showing. */
  elapsedMs: number;
  /** What to draw behind the text. It comes from the app, because intro may not import render. */
  backdrop?: ReactNode;
  credits: readonly CreditEntry[];
  /** Whether Skip and Escape may end it now. */
  skippable: boolean;
  onSkip(): void;
}

const CAPTION_KEYS: Record<MontageCaption, string> = {
  congratulations: 'congratulations.body',
  city: 'congratulations.story',
};

/** The montage, the credits, the transmission and the last shot of the ending. It only draws. */
export function OutroOverlay({
  view,
  elapsedMs,
  backdrop,
  credits,
  skippable,
  onSkip,
}: OutroOverlayProps) {
  const { t } = useTranslation();
  const text = t(`outro.line${view.line + 1}`);
  const caption = view.phase === 'montage' ? OUTRO_MONTAGE[view.line]?.caption : undefined;
  const black = view.phase === 'credits' || view.phase === 'pause';

  return (
    <div
      className="intro outro"
      role="dialog"
      aria-modal="true"
      aria-label={t('outro.sender')}
      tabIndex={-1}
      data-exiting={view.exiting}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && skippable) onSkip();
      }}
    >
      <IntroScene paragraph={null} />
      {backdrop}
      {black && <div className="outro__black" data-testid="outro-black" aria-hidden="true" />}

      {skippable && (
        <button type="button" className="intro__skip" autoFocus onClick={onSkip}>
          {t('intro.skip')}
        </button>
      )}

      {caption && (
        <section key={view.line} className="transmission">
          <p className="transmission__sender">
            <span className="transmission__dot" aria-hidden="true" />
            {t('intro.sender')}
          </p>
          <p className="transmission__line">{t(CAPTION_KEYS[caption])}</p>
        </section>
      )}

      {view.phase === 'credits' && (
        <section
          className="credits"
          data-testid="credits"
          aria-label={t('credits.label')}
          style={{ '--credits-ms': `${OUTRO_CREDITS_MS}ms` } as CSSProperties}
        >
          <div className="credits__roll">
            <h2 className="credits__title">{t('app.title')}</h2>
            <dl className="credits__list">
              {credits.map(({ label, value }) => (
                <div key={label} className="credits__entry">
                  <dt>{t(`credits.${label}`)}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="credits__note">{t('credits.generated')}</p>
            <p className="credits__thanks">{t('credits.thanks')}</p>
          </div>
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

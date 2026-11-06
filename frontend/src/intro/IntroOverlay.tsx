import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { IntroScene } from './IntroScene';
import type { IntroView } from './intro-view';
import { enterDirection } from './timeline';

interface IntroOverlayProps {
  view: IntroView;
  /** The 3D picture over the drawn scene. It comes from the app, as intro may not import render. */
  backdrop?: ReactNode;
  onBegin(): void;
  onSkip(): void;
  onToggleMute(): void;
}

/** The story, over the level selector. It only draws: the app runs its clock and its music. */
export function IntroOverlay({ view, backdrop, onBegin, onSkip, onToggleMute }: IntroOverlayProps) {
  const { t } = useTranslation();
  const muteLabel = view.muted ? t('intro.unmute') : t('intro.mute');

  return (
    <div
      className="intro"
      role="dialog"
      aria-modal="true"
      aria-label={t('app.title')}
      data-exiting={view.exiting}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onSkip();
      }}
    >
      <IntroScene paragraph={view.started ? view.paragraph : null} />
      {backdrop}

      {view.started && (
        <button
          type="button"
          className="intro__mute"
          onClick={onToggleMute}
          aria-label={muteLabel}
          title={muteLabel}
        >
          <span aria-hidden="true">{view.muted ? '🔇' : '🔊'}</span>
        </button>
      )}

      <button type="button" className="intro__skip" onClick={onSkip}>
        {t('intro.skip')}
      </button>

      {view.started ? (
        <div className="transmission">
          <p className="transmission__sender">
            <span className="transmission__dot" aria-hidden="true" />
            {t('intro.sender')}
          </p>
          {/* The key restarts the entrance each time the paragraph changes. */}
          <p
            key={view.paragraph}
            className={`intro__paragraph intro__paragraph--${enterDirection(view.paragraph)}`}
            data-testid="intro-paragraph"
          >
            {t(`intro.p${view.paragraph + 1}`)}
          </p>
        </div>
      ) : (
        <div className="intro__start">
          <h2 className="intro__title">{t('app.title')}</h2>
          <button type="button" className="primary-button" autoFocus onClick={onBegin}>
            {t('intro.begin')}
          </button>
        </div>
      )}
    </div>
  );
}

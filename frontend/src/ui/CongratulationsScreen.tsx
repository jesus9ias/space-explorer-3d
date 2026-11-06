import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface CongratulationsScreenProps {
  onContinue(): void;
  /** What to draw behind the text. It comes from the app, because ui may not import intro. */
  backdrop?: ReactNode;
}

/** The apparent end of the story, as a message over the lander's approach (spec 8.1). */
export function CongratulationsScreen({ onContinue, backdrop }: CongratulationsScreenProps) {
  const { t } = useTranslation();
  return (
    <main className="closing-story">
      {backdrop}
      <div className="closing-story__content transmission">
        <p className="transmission__sender">
          <span className="transmission__dot" aria-hidden="true" />
          {t('intro.sender')}
        </p>
        <h1>{t('congratulations.title')}</h1>
        <p>{t('congratulations.body')}</p>
        <p>{t('congratulations.story')}</p>
        <div className="dialog__actions">
          <button type="button" className="primary-button" autoFocus onClick={onContinue}>
            {t('congratulations.back')}
          </button>
        </div>
      </div>
    </main>
  );
}

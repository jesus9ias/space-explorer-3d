import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface CongratulationsScreenProps {
  onContinue(): void;
  /** What to draw behind the text. It comes from the app, because ui may not import intro. */
  backdrop?: ReactNode;
}

/** The closing beat of the story (spec 8). */
export function CongratulationsScreen({ onContinue, backdrop }: CongratulationsScreenProps) {
  const { t } = useTranslation();
  return (
    <main className="closing-story">
      {backdrop}
      <div className="closing-story__content">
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

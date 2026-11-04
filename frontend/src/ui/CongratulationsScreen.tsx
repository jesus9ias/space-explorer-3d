import { useTranslation } from 'react-i18next';

/** Stage 7 adds the closing story beat here. */
export function CongratulationsScreen({ onContinue }: { onContinue(): void }) {
  const { t } = useTranslation();
  return (
    <main className="briefing">
      <h1>{t('congratulations.title')}</h1>
      <p>{t('congratulations.body')}</p>
      <div className="dialog__actions">
        <button type="button" className="primary-button" autoFocus onClick={onContinue}>
          {t('congratulations.back')}
        </button>
      </div>
    </main>
  );
}

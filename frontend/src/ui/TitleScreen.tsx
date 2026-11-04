import { useTranslation } from 'react-i18next';
import { LANGUAGES, type Language } from '../content/language';

interface TitleScreenProps {
  language: Language;
  onLanguageChange: (language: Language) => void;
  onLaunch?: () => void;
}

export function TitleScreen({ language, onLanguageChange, onLaunch }: TitleScreenProps) {
  const { t } = useTranslation();

  return (
    <main className="title-screen">
      <h1>{t('app.title')}</h1>
      {onLaunch && (
        <button type="button" className="primary-button" autoFocus onClick={onLaunch}>
          {t('title.launch')}
        </button>
      )}
      <div className="language-switch" role="group" aria-label={t('language.label')}>
        {LANGUAGES.map((code) => (
          <button
            key={code}
            type="button"
            aria-pressed={code === language}
            onClick={() => onLanguageChange(code)}
          >
            {t(`language.${code}`)}
          </button>
        ))}
      </div>
    </main>
  );
}

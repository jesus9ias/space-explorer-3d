import { useTranslation } from 'react-i18next';
import { LANGUAGES, type Language } from '../content/language';

interface TitleScreenProps {
  language: Language;
  onLanguageChange: (language: Language) => void;
}

export function TitleScreen({ language, onLanguageChange }: TitleScreenProps) {
  const { t } = useTranslation();

  return (
    <main className="title-screen">
      <h1>{t('app.title')}</h1>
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

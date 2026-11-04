import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { Language } from '../../content/language';
import { NoWebGLMessage } from '../../ui/NoWebGLMessage';
import { TitleScreen } from '../../ui/TitleScreen';
import { defaultLanguage } from '../language';

interface RootScreenProps {
  webgl2: boolean;
}

export function RootScreen({ webgl2 }: RootScreenProps) {
  const { i18n } = useTranslation();
  const language = defaultLanguage(i18n.language);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  if (!webgl2) return <NoWebGLMessage />;

  const changeLanguage = (next: Language) => {
    void i18n.changeLanguage(next);
  };

  return <TitleScreen language={language} onLanguageChange={changeLanguage} />;
}

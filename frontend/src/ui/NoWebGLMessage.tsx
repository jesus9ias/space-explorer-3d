import { useTranslation } from 'react-i18next';

export function NoWebGLMessage() {
  const { t } = useTranslation();

  return (
    <main className="title-screen" role="alert">
      <h1>{t('noWebgl.title')}</h1>
      <p>{t('noWebgl.body')}</p>
    </main>
  );
}

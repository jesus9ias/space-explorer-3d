import { useTranslation } from 'react-i18next';
import type { BriefingView } from './view-types';

const SITE_TYPES = ['surface', 'underwater', 'buried'] as const;

interface BriefingScreenProps {
  view: BriefingView;
  onLaunch(): void;
  onBack(): void;
}

export function BriefingScreen({ view, onLaunch, onBack }: BriefingScreenProps) {
  const { t } = useTranslation();
  return (
    <main className="briefing">
      <p className="dialog__eyebrow">{t('briefing.eyebrow')}</p>
      <h1>{view.name}</h1>
      <section>
        <h2>{t('briefing.minerals')}</h2>
        {SITE_TYPES.filter((type) => view.minerals[type] > 0).map((type) => (
          <p key={type}>{t(`briefing.${type}`, { count: view.minerals[type] })}</p>
        ))}
      </section>
      <section>
        <h2>{t('briefing.resources')}</h2>
        <p>{t('briefing.fuel', { value: view.fuel })}</p>
        {view.battery !== null && <p>{t('briefing.battery', { value: view.battery })}</p>}
        {view.laser !== null && <p>{t('briefing.laser', { value: view.laser })}</p>}
        <p>{t('briefing.hp', { value: view.hp })}</p>
      </section>
      <div className="dialog__actions">
        <button type="button" className="primary-button" autoFocus onClick={onLaunch}>
          {t('briefing.launch')}
        </button>
        <button type="button" onClick={onBack}>
          {t('briefing.back')}
        </button>
      </div>
    </main>
  );
}

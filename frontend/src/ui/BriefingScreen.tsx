import { useTranslation } from 'react-i18next';
import type { ModuleId } from '../content/types';
import type { BriefingView, LoadoutView } from './view-types';

const SITE_TYPES = ['surface', 'underwater', 'buried'] as const;

interface BriefingScreenProps {
  view: BriefingView;
  loadout?: LoadoutView;
  onToggleModule?: (id: ModuleId) => void;
  onLaunch(): void;
  onBack(): void;
}

function Loadout({
  loadout,
  onToggleModule,
}: {
  loadout: LoadoutView;
  onToggleModule?: (id: ModuleId) => void;
}) {
  const { t } = useTranslation();
  return (
    <section>
      <h2>{t('loadout.title')}</h2>
      {loadout.isEmpty ? (
        <p>{t('loadout.empty')}</p>
      ) : (
        <>
          <p>{t('loadout.slots', { used: loadout.used, slots: loadout.slots })}</p>
          <div className="loadout-modules">
            {loadout.modules.map((module) => (
              <button
                key={module.id}
                type="button"
                className="loadout-module"
                aria-pressed={module.equipped}
                disabled={!module.canToggle}
                onClick={() => onToggleModule?.(module.id)}
              >
                <strong>{t(`module.${module.id}.name`)}</strong>
                <span>{t(`module.${module.id}.effect`)}</span>
                {module.recommended && <span>{t('loadout.recommended')}</span>}
                {module.noEffect && <span>{t('loadout.noEffect')}</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function BriefingScreen({
  view,
  loadout,
  onToggleModule,
  onLaunch,
  onBack,
}: BriefingScreenProps) {
  const { t } = useTranslation();
  return (
    <main className="briefing">
      <p className="dialog__eyebrow">{t('briefing.eyebrow')}</p>
      <h1>{view.name}</h1>
      {view.slug && <p className="briefing__tip">{t(`briefingTip.${view.slug}`)}</p>}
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
      {loadout && <Loadout loadout={loadout} onToggleModule={onToggleModule} />}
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

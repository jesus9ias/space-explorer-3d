import { useTranslation } from 'react-i18next';
import type { ModuleId, WorldType } from '../content/types';
import { Icon } from './Icon';
import { moduleIcon } from './module-icons';
import { PlanetOrb } from './PlanetOrb';
import type { BriefingView, LoadoutView, WarlordBriefingView } from './view-types';

const SITE_TYPES = ['surface', 'underwater', 'buried', 'carried'] as const;
const ORB_SIZE = 120;

interface BriefingScreenProps {
  view: BriefingView;
  /** For the orb only. The resources of the view say what the mission has. */
  worldType?: WorldType;
  loadout?: LoadoutView;
  onToggleModule?: (id: ModuleId) => void;
  onLaunch(): void;
  onBack(): void;
}

/** What the relics in storage mean for the fight against the Warlord (spec 18.6). */
function WarlordRelics({ relics }: { relics: WarlordBriefingView }) {
  const { t } = useTranslation();
  return (
    <section className="briefing__group briefing__relics" data-ready={relics.canDefeat}>
      <h2>{t('briefing.relics')}</h2>
      <p className="briefing__warlord">
        <Icon name="relic" size={18} />
        <span>{t(relics.canDefeat ? 'briefing.warlordReady' : 'briefing.warlordBlocked')}</span>
      </p>
      {relics.missingShards > 0 && (
        <p>{t('briefing.missingShards', { count: relics.missingShards })}</p>
      )}
      {relics.missingLens && <p>{t('briefing.missingLens')}</p>}
      <p>{t('briefing.powerCells', { count: relics.powerCells })}</p>
    </section>
  );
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
    <section className="briefing__group">
      <div className="briefing__group-head">
        <h2>{t('loadout.title')}</h2>
        {!loadout.isEmpty && (
          <div className="slots">
            <span className="slot-pips" aria-hidden="true">
              {Array.from({ length: loadout.slots }, (_, index) => (
                <i key={index} data-on={index < loadout.used} />
              ))}
            </span>
            <p>{t('loadout.slots', { used: loadout.used, slots: loadout.slots })}</p>
          </div>
        )}
      </div>
      {loadout.isEmpty ? (
        <p>{t('loadout.empty')}</p>
      ) : (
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
              <span className="gain-icon">
                <Icon name={moduleIcon(module.id)} />
              </span>
              <span className="loadout-module__text">
                <strong>{t(`module.${module.id}.name`)}</strong>
                <small>{t(`module.${module.id}.effect`)}</small>
                {module.recommended && <em>{t('loadout.recommended')}</em>}
                {module.noEffect && <em>{t('loadout.noEffect')}</em>}
              </span>
              {module.equipped && <Icon name="check" />}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export function BriefingScreen({
  view,
  worldType,
  loadout,
  onToggleModule,
  onLaunch,
  onBack,
}: BriefingScreenProps) {
  const { t } = useTranslation();
  return (
    <main className="briefing">
      <div className="briefing__grid">
        <div className="briefing__side">
          <PlanetOrb worldType={worldType} size={ORB_SIZE} />
          <div>
            <p className="eyebrow">{t('briefing.eyebrow')}</p>
            <h1>{view.name}</h1>
          </div>
          {view.slug && <p className="briefing__tip">{t(`briefingTip.${view.slug}`)}</p>}
          <section className="briefing__group">
            <h2>{t('briefing.minerals')}</h2>
            {SITE_TYPES.filter((type) => (view.minerals[type] ?? 0) > 0).map((type) => (
              <p key={type} className="briefing__site">
                <Icon name={type} />
                <span>{t(`briefing.${type}`, { count: view.minerals[type] })}</span>
              </p>
            ))}
          </section>
          <section className="briefing__group">
            <h2>{t('briefing.resources')}</h2>
            <div className="briefing__resources">
              <p>{t('briefing.fuel', { value: view.fuel })}</p>
              {view.battery !== null && <p>{t('briefing.battery', { value: view.battery })}</p>}
              {view.laser !== null && <p>{t('briefing.laser', { value: view.laser })}</p>}
              <p>{t('briefing.hp', { value: view.hp })}</p>
            </div>
          </section>
          {view.warlord && <WarlordRelics relics={view.warlord} />}
        </div>
        {loadout && <Loadout loadout={loadout} onToggleModule={onToggleModule} />}
      </div>
      <div className="briefing__actions">
        <button type="button" className="button" onClick={onBack}>
          <Icon name="back" />
          {t('briefing.back')}
        </button>
        <button
          type="button"
          className="button button--primary button--large"
          autoFocus
          onClick={onLaunch}
        >
          {t('briefing.launch')}
          <Icon name="next" />
        </button>
      </div>
    </main>
  );
}

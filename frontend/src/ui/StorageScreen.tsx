import { useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import { moduleFamily, moduleIcon } from './module-icons';
import type { StorageView } from './view-types';

interface StorageScreenProps {
  view: StorageView;
  /** Pictures of the mineral kinds. They may not be ready, or the browser may not draw them. */
  previews: Partial<Record<string, string>>;
  onClose(): void;
}

function Preview({ src, alt }: { src: string | undefined; alt: string }) {
  if (!src) return <div className="storage-item__picture" aria-hidden="true" />;
  return <img className="storage-item__picture" src={src} alt={alt} />;
}

export function StorageScreen({ view, previews, onClose }: StorageScreenProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'minerals' | 'modules' | 'relics'>('minerals');
  const tabs = view.relics
    ? (['minerals', 'modules', 'relics'] as const)
    : (['minerals', 'modules'] as const);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
  };

  return (
    <div className="dialog-backdrop">
      <div
        className="dialog dialog--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="storage-title"
        onKeyDown={onKeyDown}
      >
        <h2 id="storage-title">{t('storage.title')}</h2>
        <div className="segmented" role="tablist">
          {tabs.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={tab === name}
              aria-pressed={tab === name}
              onClick={() => setTab(name)}
            >
              {t(`storage.${name}`)}
            </button>
          ))}
        </div>

        {tab === 'relics' && view.relics ? (
          <ul className="storage-list">
            {view.relics.map((relic) => {
              const name = relic.found ? t(`relic.${relic.relicId}.name`) : t('storage.unknown');
              return (
                <li
                  key={relic.id}
                  className="storage-item"
                  aria-label={name}
                  data-silhouette={!relic.found}
                >
                  <span className="storage-item__tile" data-family="relic">
                    <Icon name="relic" size={28} />
                  </span>
                  <div>
                    <h3>{name}</h3>
                    {relic.found && (
                      <>
                        <p>{t(`relic.${relic.relicId}.lore`)}</p>
                        <p>{t('storage.foundOn', { planet: relic.planet })}</p>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : tab === 'minerals' ? (
          <ul className="storage-list">
            {view.minerals.map((mineral) => {
              const name = mineral.found ? t(`mineral.${mineral.kind}.name`) : t('storage.unknown');
              return (
                <li
                  key={mineral.kind}
                  className="storage-item"
                  aria-label={name}
                  data-silhouette={!mineral.found}
                >
                  <Preview src={previews[mineral.kind]} alt={mineral.found ? name : ''} />
                  <div>
                    <h3>{name}</h3>
                    {mineral.found && (
                      <>
                        <p>{t(`mineral.${mineral.kind}.lore`)}</p>
                        <p>{t('storage.fromPlanet', { planet: mineral.planet })}</p>
                        <p>{t('storage.recovered', { count: mineral.count })}</p>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="storage-list">
            {view.modules.map((module) => {
              const name = module.found ? t(`module.${module.id}.name`) : t('storage.unknown');
              return (
                <li
                  key={module.id}
                  className="storage-item"
                  aria-label={name}
                  data-silhouette={!module.found}
                >
                  {module.found ? (
                    <span className="storage-item__tile" data-family={moduleFamily(module.id)}>
                      <Icon name={moduleIcon(module.id)} size={28} />
                    </span>
                  ) : (
                    <span className="storage-item__tile">
                      <Icon name="chip" size={28} />
                    </span>
                  )}
                  <div>
                    <h3>{name}</h3>
                    {module.found && (
                      <>
                        <p>{t(`module.${module.id}.effect`)}</p>
                        <p>{t('storage.foundOn', { planet: module.planet })}</p>
                        {module.equipped && (
                          <p className="storage-item__equipped">{t('storage.equipped')}</p>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="dialog__actions">
          <button type="button" className="button button--primary" autoFocus onClick={onClose}>
            {t('storage.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

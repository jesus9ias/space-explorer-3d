import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Stars } from './Stars';
import type { DossierView } from './view-types';

const PARAGRAPHS = ['p1', 'p2', 'p3'];

export function PlanetDossier({ view, onClose }: { view: DossierView; onClose(): void }) {
  const { t } = useTranslation();
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
  };
  return (
    <div className="dialog-backdrop">
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dossier-title"
        onKeyDown={onKeyDown}
      >
        <p className="dialog__eyebrow">{t('dossier.eyebrow')}</p>
        <div className="level-card__head">
          <span className="level-card__icon" aria-hidden="true">
            {view.icon}
          </span>
          <div>
            <div className="level-card__code">{view.designation}</div>
            <h2 id="dossier-title" className="level-card__name">
              {view.name}
            </h2>
          </div>
        </div>
        <dl className="dossier-stats">
          <div>
            <dt>{t('dossier.distance')}</dt>
            <dd>{t('select.distance', { value: view.distanceLy })}</dd>
          </div>
          <div>
            <dt>{t('dossier.mass')}</dt>
            <dd>{t('dossier.massValue', { value: view.massEarths })}</dd>
          </div>
          <div>
            <dt>{t('dossier.gravity')}</dt>
            <dd>{t('dossier.gravityValue', { value: view.gravity })}</dd>
          </div>
        </dl>
        {view.results && (
          <div className="dossier-results">
            <Stars count={view.results.stars} />
            {view.results.bestScore !== null && (
              <p>{t('select.bestScore', { value: view.results.bestScore })}</p>
            )}
            {view.results.bestTime !== null && (
              <p>{t('select.bestTime', { value: view.results.bestTime })}</p>
            )}
            <p>{t('dossier.completions', { count: view.results.completions })}</p>
            {view.results.mineralsFound !== undefined && (
              <p>{t('dossier.mineralsFound', { count: view.results.mineralsFound })}</p>
            )}
            {view.results.itemsTotal !== undefined && view.results.itemsTotal > 0 && (
              <p>
                {t('dossier.itemsFound', {
                  found: view.results.itemsFound,
                  total: view.results.itemsTotal,
                })}
              </p>
            )}
          </div>
        )}
        <h3>{t('dossier.characteristics')}</h3>
        {PARAGRAPHS.map((paragraph) => (
          <p key={paragraph} data-testid="lore">
            {t(`planet.info.${view.slug}.${paragraph}`)}
          </p>
        ))}
        <div className="dialog__actions">
          <button type="button" autoFocus onClick={onClose}>
            {t('dossier.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

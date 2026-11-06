import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { PlanetOrb } from './PlanetOrb';
import { Stars } from './Stars';
import type { DossierView } from './view-types';

const PARAGRAPHS = ['p1', 'p2', 'p3'];
const ORB_SIZE = 96;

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
        <p className="eyebrow">{t('dossier.eyebrow')}</p>
        <div className="level-card__head">
          <PlanetOrb worldType={view.worldType} locked={view.locked} size={ORB_SIZE} />
          <div>
            <div className="level-card__code">{view.designation}</div>
            <h2 id="dossier-title" className="dossier-title">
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
            <div className="dossier-results__head">
              <Stars count={view.results.stars} />
              <p>{t('dossier.completions', { count: view.results.completions })}</p>
            </div>
            <dl>
              {view.results.bestScore !== null && (
                <div>
                  <dt>{t('dossier.bestScore')}</dt>
                  <dd>{view.results.bestScore}</dd>
                </div>
              )}
              {view.results.bestTime !== null && (
                <div>
                  <dt>{t('dossier.bestTime')}</dt>
                  <dd>{t('leaderboard.seconds', { value: view.results.bestTime })}</dd>
                </div>
              )}
              {view.results.mineralsFound !== undefined && (
                <div>
                  <dt>{t('dossier.mineralsFound')}</dt>
                  <dd>{view.results.mineralsFound}</dd>
                </div>
              )}
              {view.results.itemsTotal !== undefined && view.results.itemsTotal > 0 && (
                <div>
                  <dt>{t('dossier.itemsFound')}</dt>
                  <dd>
                    {t('dossier.itemsValue', {
                      found: view.results.itemsFound,
                      total: view.results.itemsTotal,
                    })}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}
        <h3 className="dossier-lore-title">{t('dossier.characteristics')}</h3>
        {PARAGRAPHS.map((paragraph) => (
          <p key={paragraph} className="dossier-lore" data-testid="lore">
            {t(`planet.info.${view.slug}.${paragraph}`)}
          </p>
        ))}
        <div className="dialog__actions">
          <button type="button" className="button button--primary" autoFocus onClick={onClose}>
            {t('dossier.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

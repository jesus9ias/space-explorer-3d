import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { achievementTier, type AchievementId, type AchievementTier } from '../content/achievements';
import { AchievementShield } from './AchievementShield';
import { Icon } from './Icon';
import type { AchievementsView } from './view-types';

const SHIELD_SIZE = 88;
const PERCENT = 100;

const CHEVRONS: Record<AchievementTier, number> = { bronze: 1, silver: 2, gold: 3 };

interface AchievementsScreenProps {
  view: AchievementsView;
  onClose(): void;
}

export function AchievementsScreen({ view, onClose }: AchievementsScreenProps) {
  const { t } = useTranslation();
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
  };
  const percent = view.total === 0 ? 0 : (view.earned / view.total) * PERCENT;

  return (
    <div className="dialog-backdrop">
      <div
        className="dialog dialog--xwide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="achievements-title"
        onKeyDown={onKeyDown}
      >
        <div className="achievements-head">
          <h2 id="achievements-title">{t('achievements.title')}</h2>
          <div className="achievements-head__progress">
            <p>{t('achievements.progress', { earned: view.earned, total: view.total })}</p>
            <div className="progress-bar" aria-hidden="true">
              <i style={{ width: `${percent}%` }} />
            </div>
          </div>
        </div>

        {view.tiers && (
          <ul className="tier-legend">
            {view.tiers.map(({ tier, earned, total }) => (
              <li key={tier} className="tier-chip" data-tier={tier}>
                <span className="tier-chip__chevrons" aria-hidden="true">
                  {Array.from({ length: CHEVRONS[tier] }, (_, index) => (
                    <svg key={index} width="10" height="7" viewBox="0 2 10 7">
                      <path d="M1 7l4-3 4 3" />
                    </svg>
                  ))}
                </span>
                <span>{t(`achievements.tier.${tier}`)}</span>
                <b>{t('achievements.tierCount', { earned, total })}</b>
              </li>
            ))}
          </ul>
        )}

        <ul className="achievement-grid">
          {view.items.map((item) => {
            const id = item.id as AchievementId;
            const earned = item.date !== null;
            const name = item.concealed
              ? t('achievements.hidden')
              : t(`achievement.${item.id}.name`);
            return (
              <li
                key={item.id}
                className="achievement"
                aria-label={name}
                data-earned={earned}
                data-tier={earned ? achievementTier(id) : undefined}
              >
                <AchievementShield
                  id={id}
                  state={earned ? 'earned' : item.concealed ? 'hidden' : 'locked'}
                  size={SHIELD_SIZE}
                />
                <h3>{name}</h3>
                <p>
                  {item.concealed
                    ? t('achievements.hidden')
                    : t(`achievement.${item.id}.description`)}
                </p>
                <p className="achievement__state">
                  <Icon name={earned ? 'check' : 'lock'} size={14} />
                  <span>
                    {earned ? t('achievements.earnedOn', { date: item.date }) : t('select.locked')}
                  </span>
                </p>
              </li>
            );
          })}
        </ul>

        <div className="dialog__actions">
          <button type="button" className="button button--primary" autoFocus onClick={onClose}>
            {t('achievements.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

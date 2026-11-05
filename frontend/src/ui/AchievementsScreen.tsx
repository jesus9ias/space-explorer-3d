import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { AchievementsView } from './view-types';

interface AchievementsScreenProps {
  view: AchievementsView;
  onClose(): void;
}

export function AchievementsScreen({ view, onClose }: AchievementsScreenProps) {
  const { t } = useTranslation();
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
  };

  return (
    <div className="dialog-backdrop">
      <div
        className="dialog dialog--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="achievements-title"
        onKeyDown={onKeyDown}
      >
        <h2 id="achievements-title">{t('achievements.title')}</h2>
        <p>{t('achievements.progress', { earned: view.earned, total: view.total })}</p>

        <ul className="storage-list">
          {view.items.map((item) => {
            const name = item.concealed
              ? t('achievements.hidden')
              : t(`achievement.${item.id}.name`);
            return (
              <li
                key={item.id}
                className="storage-item achievement"
                aria-label={name}
                data-earned={item.date !== null}
              >
                <div>
                  <h3>{name}</h3>
                  <p>
                    {item.concealed
                      ? t('achievements.hidden')
                      : t(`achievement.${item.id}.description`)}
                  </p>
                  {item.date !== null && <p>{t('achievements.earnedOn', { date: item.date })}</p>}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="dialog__actions">
          <button type="button" autoFocus onClick={onClose}>
            {t('achievements.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

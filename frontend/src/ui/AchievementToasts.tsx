import { useTranslation } from 'react-i18next';
import type { AchievementId } from '../content/achievements';
import { AchievementShield } from './AchievementShield';
import type { ToastView } from './view-types';

const SHIELD_SIZE = 40;

/** Announces achievements over any screen, without taking the focus from the game. */
export function AchievementToasts({ toasts }: { toasts: readonly ToastView[] }) {
  const { t } = useTranslation();
  if (toasts.length === 0) return null;
  return (
    <div className="toasts" role="status">
      {toasts.map((toast) => (
        <div key={toast.key} className="toast" data-testid="achievement-toast">
          <AchievementShield id={toast.id as AchievementId} state="earned" size={SHIELD_SIZE} />
          <div>
            <span className="toast__label">{t('achievements.unlocked')}</span>
            <strong>{t(`achievement.${toast.id}.name`)}</strong>
          </div>
        </div>
      ))}
    </div>
  );
}

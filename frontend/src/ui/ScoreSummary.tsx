import { useTranslation } from 'react-i18next';
import type { AchievementId } from '../content/achievements';
import { AchievementShield } from './AchievementShield';
import { Icon, type IconName } from './Icon';
import { Stars } from './Stars';
import type { CompleteSummaryView } from './view-types';

const STAR_SIZE = 46;
const SHIELD_SIZE = 34;

function Gain({ icon, text }: { icon: IconName; text: string }) {
  return (
    <li>
      <span className="gain-icon">
        <Icon name={icon} />
      </span>
      <span>{text}</span>
    </li>
  );
}

export function ScoreSummary({ summary }: { summary: CompleteSummaryView }) {
  const { t } = useTranslation();
  const { records } = summary;
  const hasGains =
    summary.minerals.length + summary.modules.length + summary.achievements.length > 0 ||
    summary.tools.length > 0;

  return (
    <div className="score-summary">
      <Stars count={summary.stars} size={STAR_SIZE} pop />
      <ul className="score-rows" aria-label={t('score.title')}>
        {summary.rows.map((row) => (
          <li key={row.key}>
            <span>{t(`score.${row.key}`, { value: row.value })}</span>
            <b>{t('score.points', { points: row.points })}</b>
          </li>
        ))}
      </ul>
      <p className="score-total">
        <span>{t('score.totalLabel')}</span> <b>{summary.total}</b>
      </p>
      <div className="score-records">
        {records.score && <span>{t('score.newScore')}</span>}
        {records.time && <span>{t('score.newTime')}</span>}
        {records.stars && <span>{t('score.newStars')}</span>}
        {records.topRank !== null && <span>{t('score.topRun', { rank: records.topRank })}</span>}
      </div>
      {hasGains && (
        <ul className="score-gains">
          {summary.minerals.map(({ kind, amount }) => (
            <Gain
              key={`mineral-${kind}`}
              icon="gem"
              text={t('score.recovered', { name: t(`mineral.${kind}.name`), amount })}
            />
          ))}
          {summary.modules.map((id) => (
            <Gain
              key={`module-${id}`}
              icon="chip"
              text={t('score.newModule', { name: t(`module.${id}.name`) })}
            />
          ))}
          {summary.achievements.map((id) => (
            <li key={`achievement-${id}`}>
              <span className="gain-icon gain-icon--shield">
                <AchievementShield id={id as AchievementId} state="earned" size={SHIELD_SIZE} />
              </span>
              <span>{t('score.achievement', { name: t(`achievement.${id}.name`) })}</span>
            </li>
          ))}
          {summary.tools.map((tool) => (
            <Gain
              key={`tool-${tool}`}
              icon="tool"
              text={t('score.newTool', { name: t(`hud.${tool}`) })}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

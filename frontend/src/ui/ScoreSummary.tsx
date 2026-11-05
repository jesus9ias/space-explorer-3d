import { useTranslation } from 'react-i18next';
import { Stars } from './Stars';
import type { CompleteSummaryView } from './view-types';

export function ScoreSummary({ summary }: { summary: CompleteSummaryView }) {
  const { t } = useTranslation();
  const { records } = summary;
  const gains = [
    ...summary.minerals.map(({ kind, amount }) =>
      t('score.recovered', { name: t(`mineral.${kind}.name`), amount }),
    ),
    ...summary.modules.map((id) => t('score.newModule', { name: t(`module.${id}.name`) })),
    ...summary.achievements.map((id) =>
      t('score.achievement', { name: t(`achievement.${id}.name`) }),
    ),
    ...summary.tools.map((tool) => t('score.newTool', { name: t(`hud.${tool}`) })),
  ];

  return (
    <div className="score-summary">
      <Stars count={summary.stars} />
      <ul className="score-rows" aria-label={t('score.title')}>
        {summary.rows.map((row) => (
          <li key={row.key}>
            <span>{t(`score.${row.key}`, { value: row.value })}</span>
            <span>{t('score.points', { points: row.points })}</span>
          </li>
        ))}
      </ul>
      <p className="score-total">{t('score.total', { value: summary.total })}</p>
      <div className="score-records">
        {records.score && <span>{t('score.newScore')}</span>}
        {records.time && <span>{t('score.newTime')}</span>}
        {records.stars && <span>{t('score.newStars')}</span>}
        {records.topRank !== null && <span>{t('score.topRun', { rank: records.topRank })}</span>}
      </div>
      {gains.length > 0 && (
        <ul className="score-gains">
          {gains.map((gain) => (
            <li key={gain}>{gain}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Stars } from './Stars';
import type { LeaderboardView } from './view-types';

interface LeaderboardScreenProps {
  view: LeaderboardView;
  onClose(): void;
}

export function LeaderboardScreen({ view, onClose }: LeaderboardScreenProps) {
  const { t } = useTranslation();
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
  };
  const seconds = (value: number) => t('leaderboard.seconds', { value });

  return (
    <div className="dialog-backdrop">
      <div
        className="dialog dialog--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-title"
        onKeyDown={onKeyDown}
      >
        <h2 id="leaderboard-title">{t('leaderboard.title')}</h2>

        {view.levels.length === 0 ? (
          <p>{t('leaderboard.empty')}</p>
        ) : (
          <>
            <p className="score-total">
              <span>{t('leaderboard.totalLabel')}</span> <b>{view.campaignTotal}</b>
            </p>

            <h3>{t('leaderboard.byLevel')}</h3>
            <div className="table-scroll">
              <table className="score-table" aria-label={t('leaderboard.byLevel')}>
                <thead>
                  <tr>
                    <th scope="col">{t('leaderboard.planet')}</th>
                    <th scope="col">{t('leaderboard.score')}</th>
                    <th scope="col">{t('leaderboard.time')}</th>
                    <th scope="col">{t('leaderboard.stars')}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.levels.map((level) => (
                    <tr key={level.slug}>
                      <th scope="row">{level.planet}</th>
                      <td>{level.bestScore}</td>
                      <td>{seconds(level.bestTime)}</td>
                      <td>
                        <Stars count={level.stars} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3>{t('leaderboard.topRuns')}</h3>
            <div className="table-scroll">
              <table className="score-table" aria-label={t('leaderboard.topRuns')}>
                <thead>
                  <tr>
                    <th scope="col">{t('leaderboard.rank')}</th>
                    <th scope="col">{t('leaderboard.score')}</th>
                    <th scope="col">{t('leaderboard.planet')}</th>
                    <th scope="col">{t('leaderboard.time')}</th>
                    <th scope="col">{t('leaderboard.date')}</th>
                    <th scope="col">{t('leaderboard.player')}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.topRuns.map((run) => (
                    <tr key={run.rank}>
                      <td>{run.rank}</td>
                      <td>{run.score}</td>
                      <td>{run.planet}</td>
                      <td>{seconds(run.time)}</td>
                      <td>{run.date}</td>
                      <td>{run.player}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="dialog__actions">
          <button type="button" className="button button--primary" autoFocus onClick={onClose}>
            {t('leaderboard.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

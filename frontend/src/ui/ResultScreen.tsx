import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import { ScoreSummary } from './ScoreSummary';
import type { CompleteSummaryView, ResultView } from './view-types';

interface ResultScreenProps {
  view: ResultView;
  /** What the commit of a completed mission recorded. */
  summary?: CompleteSummaryView | null | undefined;
  onRestart(): void;
  /** Given when a failed mission can go back to its checkpoint (spec 5.8). */
  onRetry?: () => void;
  onExit(): void;
  /** Offered only after a completed mission, when there is a next planet. */
  onNext?: () => void;
}

function Details({ view }: { view: ResultView }) {
  const { t } = useTranslation();
  switch (view.kind) {
    case 'complete':
      return (
        <div className="result-details">
          <p>{t('result.minerals', { collected: view.collected, required: view.required })}</p>
          <p>{t('result.time', { seconds: view.seconds })}</p>
          <p>{t('result.fuel', { percent: view.fuelPercent })}</p>
          <p>{t('result.hp', { hp: view.hp })}</p>
        </div>
      );
    case 'failed':
      return (
        <div className="result-failure">
          <div className="result-cause">
            <Icon name="cross" size={22} />
            <div>
              <p>{t(`cause.${view.cause}`)}</p>
              {(view.mineralsLost > 0 || view.itemsLost > 0) && (
                <p className="result-cause__lost">
                  {t('result.lost', { minerals: view.mineralsLost, items: view.itemsLost })}
                </p>
              )}
            </div>
          </div>
          <p className="result-tip">
            <Icon name="info" />
            <span>{t(`tip.${view.cause}`)}</span>
          </p>
        </div>
      );
    case 'aborted':
      return (
        <div className="result-failure">
          <div className="result-cause">
            <Icon name="cross" size={22} />
            <div>
              <p>{t('result.minerals', { collected: view.collected, required: view.required })}</p>
              <p className="result-cause__lost">{t('result.abortedNote')}</p>
            </div>
          </div>
        </div>
      );
  }
}

export function ResultScreen({
  view,
  summary,
  onRestart,
  onRetry,
  onExit,
  onNext,
}: ResultScreenProps) {
  const { t } = useTranslation();
  const complete = view.kind === 'complete';
  const retry = view.kind === 'failed' ? onRetry : undefined;
  const restartIsPrimary = !complete && !retry;
  const showNext = complete && onNext !== undefined;
  const backIsPrimary = complete && !showNext;
  return (
    <div
      className="modal night"
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onExit();
      }}
    >
      <div className={`modal__panel modal__panel--result modal__panel--${view.kind}`}>
        <div className="result-head">
          {complete && (
            <span className="result-head__check">
              <Icon name="check" size={30} />
            </span>
          )}
          <h2 id="result-title">{t(`result.${view.kind}`)}</h2>
        </div>
        <div className="result-body">
          {view.kind === 'complete' && view.wormholeOpen && (
            <p className="result-wormhole">{t('result.wormholeOpen')}</p>
          )}
          {complete && summary ? <ScoreSummary summary={summary} /> : <Details view={view} />}
        </div>
        <div className="modal-actions">
          {showNext && (
            <button
              type="button"
              className="button button--primary button--large"
              autoFocus
              onClick={onNext}
            >
              {t('result.next')}
              <Icon name="next" />
            </button>
          )}
          {retry && (
            <button
              type="button"
              className="button button--primary button--large"
              autoFocus
              onClick={retry}
            >
              <Icon name="replay" />
              {t('result.retry')}
            </button>
          )}
          <button
            type="button"
            className={restartIsPrimary ? 'button button--primary button--large' : 'button'}
            autoFocus={restartIsPrimary}
            onClick={onRestart}
          >
            <Icon name="replay" />
            {t(complete ? 'result.replay' : 'result.restart')}
          </button>
          <button
            type="button"
            className={backIsPrimary ? 'button button--primary' : 'button'}
            autoFocus={backIsPrimary}
            onClick={onExit}
          >
            {t('result.back')}
          </button>
        </div>
      </div>
    </div>
  );
}

import { useTranslation } from 'react-i18next';
import { ScoreSummary } from './ScoreSummary';
import type { CompleteSummaryView, ResultView } from './view-types';

interface ResultScreenProps {
  view: ResultView;
  /** What the commit of a completed mission recorded. */
  summary?: CompleteSummaryView | null | undefined;
  onRestart(): void;
  onExit(): void;
  /** Offered only after a completed mission, when there is a next planet. */
  onNext?: () => void;
}

function Details({ view }: { view: ResultView }) {
  const { t } = useTranslation();
  switch (view.kind) {
    case 'complete':
      return (
        <>
          <p>{t('result.minerals', { collected: view.collected, required: view.required })}</p>
          <p>{t('result.time', { seconds: view.seconds })}</p>
          <p>{t('result.fuel', { percent: view.fuelPercent })}</p>
          <p>{t('result.hp', { hp: view.hp })}</p>
        </>
      );
    case 'failed':
      return (
        <>
          <p>{t(`cause.${view.cause}`)}</p>
          {(view.mineralsLost > 0 || view.itemsLost > 0) && (
            <p>{t('result.lost', { minerals: view.mineralsLost, items: view.itemsLost })}</p>
          )}
          <p>{t(`tip.${view.cause}`)}</p>
        </>
      );
    case 'aborted':
      return (
        <>
          <p>{t('result.minerals', { collected: view.collected, required: view.required })}</p>
          <p>{t('result.abortedNote')}</p>
        </>
      );
  }
}

export function ResultScreen({ view, summary, onRestart, onExit, onNext }: ResultScreenProps) {
  const { t } = useTranslation();
  const showNext = view.kind === 'complete' && onNext !== undefined;
  return (
    <div
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onExit();
      }}
    >
      <h2 id="result-title">{t(`result.${view.kind}`)}</h2>
      {view.kind === 'complete' && summary ? (
        <ScoreSummary summary={summary} />
      ) : (
        <Details view={view} />
      )}
      <div className="modal-actions">
        {showNext && (
          <button type="button" autoFocus onClick={onNext}>
            {t('result.next')}
          </button>
        )}
        <button type="button" autoFocus={!showNext} onClick={onRestart}>
          {t(view.kind === 'complete' ? 'result.replay' : 'result.restart')}
        </button>
        <button type="button" onClick={onExit}>
          {t('result.back')}
        </button>
      </div>
    </div>
  );
}

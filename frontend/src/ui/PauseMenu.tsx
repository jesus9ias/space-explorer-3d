import { useTranslation } from 'react-i18next';

interface PauseMenuProps {
  onContinue(): void;
  onRestart(): void;
  onExit(): void;
  /** There is no list of keys to offer on a touch device. */
  onHelp?: () => void;
}

export function PauseMenu({ onContinue, onRestart, onExit, onHelp }: PauseMenuProps) {
  const { t } = useTranslation();
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <h2 id="pause-title">{t('pause.title')}</h2>
      <div className="modal-actions">
        <button type="button" autoFocus onClick={onContinue}>
          {t('pause.continue')}
        </button>
        <button type="button" onClick={onRestart}>
          {t('pause.restart')}
        </button>
        {onHelp && (
          <button type="button" onClick={onHelp}>
            {t('pause.controls')}
          </button>
        )}
        <button type="button" onClick={onExit}>
          {t('pause.exit')}
        </button>
      </div>
    </div>
  );
}

import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';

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
    <div className="modal night" role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <div className="modal__panel modal__panel--pause">
        <h2 id="pause-title">{t('pause.title')}</h2>
        <div className="pause-actions">
          <button type="button" className="button button--primary" autoFocus onClick={onContinue}>
            <Icon name="play" />
            {t('pause.continue')}
          </button>
          <button type="button" className="button" onClick={onRestart}>
            <Icon name="replay" />
            {t('pause.restart')}
          </button>
          {onHelp && (
            <button type="button" className="button" onClick={onHelp}>
              <Icon name="keyboard" />
              {t('pause.controls')}
            </button>
          )}
          <button type="button" className="button" onClick={onExit}>
            <Icon name="exit" />
            {t('pause.exit')}
          </button>
        </div>
      </div>
    </div>
  );
}

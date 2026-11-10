import { useTranslation } from 'react-i18next';

const ACTIONS = ['move', 'thrust', 'boost', 'laser', 'fire', 'radar', 'pause', 'help'];

export function ControlsHelp({ onClose }: { onClose(): void }) {
  const { t } = useTranslation();
  return (
    <div className="modal night" role="dialog" aria-modal="true" aria-labelledby="help-title">
      <div className="modal__panel modal__panel--help">
        <h2 id="help-title">{t('help.title')}</h2>
        <dl className="controls-list">
          {ACTIONS.map((action) => (
            <div key={action}>
              <dt>
                <kbd>{t(`help.${action}Keys`)}</kbd>
              </dt>
              <dd>{t(`help.${action}`)}</dd>
            </div>
          ))}
        </dl>
        <div className="dialog__actions">
          <button type="button" className="button button--primary" autoFocus onClick={onClose}>
            {t('help.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

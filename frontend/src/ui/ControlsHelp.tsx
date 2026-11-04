import { useTranslation } from 'react-i18next';

const ACTIONS = ['move', 'thrust', 'boost', 'laser', 'radar', 'pause', 'help'];

export function ControlsHelp({ onClose }: { onClose(): void }) {
  const { t } = useTranslation();
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="help-title">
      <h2 id="help-title">{t('help.title')}</h2>
      <dl className="controls-list">
        {ACTIONS.map((action) => (
          <div key={action}>
            <dt>{t(`help.${action}Keys`)}</dt>
            <dd>{t(`help.${action}`)}</dd>
          </div>
        ))}
      </dl>
      <div className="modal-actions">
        <button type="button" autoFocus onClick={onClose}>
          {t('help.close')}
        </button>
      </div>
    </div>
  );
}

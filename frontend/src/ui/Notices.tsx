import { useTranslation } from 'react-i18next';

interface NoticesProps {
  storageAvailable: boolean;
  saveWarnings: readonly string[];
}

export function Notices({ storageAvailable, saveWarnings }: NoticesProps) {
  const { t } = useTranslation();
  if (storageAvailable && saveWarnings.length === 0) return null;
  return (
    <div className="notices" role="status">
      {!storageAvailable && <p>{t('notice.noStorage')}</p>}
      {saveWarnings.length > 0 && <p>{t('notice.invalidSave')}</p>}
    </div>
  );
}

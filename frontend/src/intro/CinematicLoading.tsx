import { useTranslation } from 'react-i18next';

const PERCENT = 100;

interface CinematicLoadingProps {
  /** A key of `cinematic.loading`. */
  phrase: string;
  /** From 0 to 1. */
  progress: number;
}

/** The loading bar over the dark picture of a cinematic that is still being built (D-68). */
export function CinematicLoading({ phrase, progress }: CinematicLoadingProps) {
  const { t } = useTranslation();
  return (
    <div className="cinematic-loading" role="status" data-testid="cinematic-loading">
      {/* The key restarts the entrance each time the phrase changes. */}
      <p key={phrase} className="cinematic-loading__phrase">
        {t(`cinematic.loading.${phrase}`)}
      </p>
      <progress
        className="cinematic-loading__bar"
        max={PERCENT}
        value={Math.round(progress * PERCENT)}
        aria-label={t('cinematic.loading.label')}
      />
    </div>
  );
}

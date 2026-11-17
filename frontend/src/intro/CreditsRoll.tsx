import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { CreditEntry } from '../content/credits';

interface CreditsRollProps {
  credits: readonly CreditEntry[];
  /** How long the roll takes to cross the screen. */
  durationMs: number;
  /** Over a picture rather than black, so the text needs a shade behind it (spec 8.2). */
  overPicture?: boolean;
}

/** The credits of both endings, rising from the bottom of the screen (spec 8.1). */
export function CreditsRoll({ credits, durationMs, overPicture = false }: CreditsRollProps) {
  const { t } = useTranslation();
  return (
    <section
      className={overPicture ? 'credits credits--over-picture' : 'credits'}
      data-testid="credits"
      aria-label={t('credits.label')}
      style={{ '--credits-ms': `${durationMs}ms` } as CSSProperties}
    >
      <div className="credits__roll">
        <h2 className="credits__title">{t('app.title')}</h2>
        <dl className="credits__list">
          {credits.map(({ label, value }) => (
            <div key={label} className="credits__entry">
              <dt>{t(`credits.${label}`)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="credits__note">{t('credits.generated')}</p>
        <p className="credits__thanks">{t('credits.thanks')}</p>
      </div>
    </section>
  );
}

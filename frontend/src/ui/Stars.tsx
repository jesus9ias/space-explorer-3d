import { useTranslation } from 'react-i18next';

const MAX_STARS = 3;

export function Stars({ count }: { count: number }) {
  const { t } = useTranslation();
  return (
    <p className="stars" role="img" aria-label={t('select.stars', { count })}>
      {'★'.repeat(count)}
      {'☆'.repeat(MAX_STARS - count)}
    </p>
  );
}

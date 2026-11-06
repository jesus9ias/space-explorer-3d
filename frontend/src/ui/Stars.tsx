import { useTranslation } from 'react-i18next';

const MAX_STARS = 3;
const STAR_PATH = 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z';

interface StarsProps {
  count: number;
  /** In pixels. */
  size?: number;
  /** Pop one after another, once, on the result of a complete mission. */
  pop?: boolean;
}

export function Stars({ count, size = 20, pop = false }: StarsProps) {
  const { t } = useTranslation();
  return (
    <p
      className={pop ? 'stars stars--pop' : 'stars'}
      role="img"
      aria-label={t('select.stars', { count })}
    >
      <span className="visually-hidden">
        {'★'.repeat(count)}
        {'☆'.repeat(MAX_STARS - count)}
      </span>
      {Array.from({ length: MAX_STARS }, (_, index) => (
        <svg
          key={index}
          className={index < count ? 'star star--filled' : 'star star--empty'}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d={STAR_PATH} />
        </svg>
      ))}
    </p>
  );
}

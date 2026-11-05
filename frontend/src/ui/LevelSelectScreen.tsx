import { useTranslation } from 'react-i18next';
import { LANGUAGES, type Language } from '../content/language';
import { Stars } from './Stars';
import type { LevelCardView } from './view-types';

interface LevelSelectScreenProps {
  cards: readonly LevelCardView[];
  language: Language;
  onPlay(levelId: number): void;
  onInfo(levelId: number): void;
  onSettings(): void;
  onStorage?: () => void;
  onLeaderboard?: () => void;
  onAchievements?: () => void;
  onReplayIntro?: () => void;
  onLanguageChange(language: Language): void;
}

function LevelCard({
  card,
  onPlay,
  onInfo,
}: {
  card: LevelCardView;
  onPlay(levelId: number): void;
  onInfo(levelId: number): void;
}) {
  const { t } = useTranslation();
  return (
    <article className="level-card" aria-label={card.name} data-locked={card.locked}>
      <div className="level-card__head">
        <span className="level-card__icon" aria-hidden="true">
          {card.locked ? '🔒' : card.icon}
        </span>
        <div>
          <div className="level-card__code">{card.designation}</div>
          <h2 className="level-card__name">{card.name}</h2>
        </div>
      </div>
      <p>{t('select.distance', { value: card.distanceLy })}</p>
      <p>{t('select.gravity', { value: card.gravity })}</p>
      {card.locked ? (
        <p className="level-card__locked">{t('select.locked')}</p>
      ) : (
        <>
          <Stars count={card.stars} />
          {card.bestScore !== null && <p>{t('select.bestScore', { value: card.bestScore })}</p>}
          {card.bestTime !== null && <p>{t('select.bestTime', { value: card.bestTime })}</p>}
          {card.hint && <p className="level-card__hint">{t(`hint.${card.hint}`)}</p>}
        </>
      )}
      <div className="level-card__actions">
        {!card.locked && (
          <button type="button" className="primary-button" onClick={() => onPlay(card.levelId)}>
            {t('select.play')}
          </button>
        )}
        <button type="button" onClick={() => onInfo(card.levelId)}>
          {t('select.info')}
        </button>
      </div>
    </article>
  );
}

export function LevelSelectScreen({
  cards,
  language,
  onPlay,
  onInfo,
  onSettings,
  onStorage,
  onLeaderboard,
  onAchievements,
  onReplayIntro,
  onLanguageChange,
}: LevelSelectScreenProps) {
  const { t } = useTranslation();
  return (
    <main className="level-select">
      <header className="level-select__bar">
        <h1>{t('app.title')}</h1>
        <div className="level-select__tools">
          <div className="language-switch" role="group" aria-label={t('language.label')}>
            {LANGUAGES.map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={code === language}
                onClick={() => onLanguageChange(code)}
              >
                {t(`language.${code}`)}
              </button>
            ))}
          </div>
          {onStorage && (
            <button type="button" onClick={onStorage}>
              {t('select.storage')}
            </button>
          )}
          {onLeaderboard && (
            <button type="button" onClick={onLeaderboard}>
              {t('select.leaderboard')}
            </button>
          )}
          {onAchievements && (
            <button type="button" onClick={onAchievements}>
              {t('select.achievements')}
            </button>
          )}
          {onReplayIntro && (
            <button type="button" onClick={onReplayIntro}>
              {t('select.replayIntro')}
            </button>
          )}
          <button type="button" onClick={onSettings}>
            {t('select.settings')}
          </button>
        </div>
      </header>
      <div className="level-grid">
        {cards.map((card) => (
          <LevelCard key={card.levelId} card={card} onPlay={onPlay} onInfo={onInfo} />
        ))}
      </div>
    </main>
  );
}

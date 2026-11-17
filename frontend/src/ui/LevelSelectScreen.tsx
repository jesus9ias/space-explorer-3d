import { useTranslation } from 'react-i18next';
import { LANGUAGES, type Language } from '../content/language';
import { Icon, type IconName } from './Icon';
import { PlanetOrb } from './PlanetOrb';
import { Stars } from './Stars';
import type { KeyboardEvent } from 'react';
import type { CampaignView, LevelCardView, RegionTabView } from './view-types';

const ORB_SIZE = 84;
const PERCENT = 100;
const HINT_ICONS: Record<string, IconName> = { item: 'gem', 'new-tool': 'tool' };

interface LevelSelectScreenProps {
  cards: readonly LevelCardView[];
  campaign?: CampaignView;
  language: Language;
  onPlay(levelId: number): void;
  onInfo(levelId: number): void;
  onSettings(): void;
  onStorage?: () => void;
  onLeaderboard?: () => void;
  onAchievements?: () => void;
  onReplayIntro?: () => void;
  /** Only once the last level has been completed. */
  onReplayOutro?: () => void;
  /** Only once the game is complete (spec 8.2). */
  onReplayFinal?: () => void;
  onLanguageChange(language: Language): void;
  /** Only once Region II is open (spec 18.2). */
  regions?: readonly RegionTabView[];
  onRegionChange?: (region: 1 | 2) => void;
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
    <article
      className="level-card"
      aria-label={card.name}
      data-locked={card.locked}
      data-current={card.current === true}
      {...(card.warlord && { 'data-warlord': true })}
    >
      <div className="level-card__head">
        <PlanetOrb worldType={card.worldType} locked={card.locked} size={ORB_SIZE} />
        <div>
          <div className="level-card__code">{card.designation}</div>
          <h3 className="level-card__name">{card.name}</h3>
        </div>
      </div>
      <div className="level-card__stats">
        <p>
          <Icon name="distance" size={16} />
          <span>{t('select.distance', { value: card.distanceLy })}</span>
        </p>
        <p>
          <Icon name="gravity" size={16} />
          <span>{t('select.gravity', { value: card.gravity })}</span>
        </p>
      </div>
      {card.locked ? (
        <p className="level-card__locked">
          <Icon name="lock" size={18} />
          <span>{t('select.locked')}</span>
        </p>
      ) : (
        <>
          <Stars count={card.stars} />
          {(card.bestScore !== null || card.bestTime !== null) && (
            <div className="level-card__results">
              {card.bestScore !== null && <p>{t('select.bestScore', { value: card.bestScore })}</p>}
              {card.bestTime !== null && <p>{t('select.bestTime', { value: card.bestTime })}</p>}
            </div>
          )}
          {card.warlord && (
            <p className="level-card__warlord">
              <Icon name="relic" size={18} />
              <span>{t('select.warlordMarker')}</span>
            </p>
          )}
          {card.hint && (
            <p className="level-card__hint">
              <Icon name={HINT_ICONS[card.hint] ?? 'gem'} size={18} />
              <span>{t(`hint.${card.hint}`)}</span>
            </p>
          )}
        </>
      )}
      <div className="level-card__actions">
        {!card.locked && (
          <button
            type="button"
            className="button button--primary"
            onClick={() => onPlay(card.levelId)}
          >
            <Icon name="play" size={18} />
            {t('select.play')}
          </button>
        )}
        <button type="button" className="button" onClick={() => onInfo(card.levelId)}>
          <Icon name="info" size={18} />
          {t('select.info')}
        </button>
      </div>
    </article>
  );
}

function RegionTabs({
  regions,
  onRegionChange,
}: {
  regions: readonly RegionTabView[];
  onRegionChange(region: 1 | 2): void;
}) {
  const { t } = useTranslation();
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const nextIndex = (index + step + regions.length) % regions.length;
    (event.currentTarget.parentElement?.children[nextIndex] as HTMLElement | undefined)?.focus();
    onRegionChange(regions[nextIndex]!.region);
  };
  return (
    <div className="region-tabs" role="tablist" aria-label={t('select.regionsLabel')}>
      {regions.map((tab, index) => (
        <button
          key={tab.region}
          type="button"
          role="tab"
          className="region-tabs__tab"
          aria-selected={tab.selected}
          tabIndex={tab.selected ? 0 : -1}
          onClick={() => onRegionChange(tab.region)}
          onKeyDown={(event) => onKeyDown(event, index)}
        >
          {t(`select.region${tab.region}`)}
        </button>
      ))}
    </div>
  );
}

function CampaignSummary({ campaign }: { campaign: CampaignView }) {
  const { t } = useTranslation();
  return (
    <section className="campaign" aria-labelledby="campaign-title">
      <div className="campaign__summary">
        <p className="eyebrow">{t('select.campaign')}</p>
        <div className="campaign__title">
          <h2 id="campaign-title">{t('select.title')}</h2>
          <span className="campaign__count" aria-hidden="true">
            {t('select.progressShort', { done: campaign.done, total: campaign.total })}
          </span>
        </div>
        <div className="progress-bar" aria-hidden="true">
          <i style={{ width: `${(campaign.done / campaign.total) * PERCENT}%` }} />
        </div>
        <p className="campaign__progress">
          {t('select.progress', {
            done: campaign.done,
            total: campaign.total,
            stars: campaign.stars,
            maxStars: campaign.maxStars,
          })}
        </p>
        {campaign.game && (
          <p className="campaign__game" data-game={campaign.game}>
            {t(`select.game.${campaign.game}`)}
          </p>
        )}
      </div>
      <ol className="campaign__route" aria-label={t('select.routeLabel')}>
        {campaign.route.map((step) => (
          <li
            key={step.levelId}
            data-state={step.state}
            {...(step.state === 'current' && { 'aria-current': 'step' as const })}
          >
            {step.name}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function LevelSelectScreen({
  cards,
  campaign,
  language,
  onPlay,
  onInfo,
  onSettings,
  onStorage,
  onLeaderboard,
  onAchievements,
  onReplayIntro,
  onReplayOutro,
  onReplayFinal,
  onLanguageChange,
  regions,
  onRegionChange,
}: LevelSelectScreenProps) {
  const { t } = useTranslation();
  return (
    <main className="level-select">
      <header className="level-select__bar">
        <div className="brand">
          <svg
            className="brand__mark"
            width="34"
            height="34"
            viewBox="0 0 34 34"
            aria-hidden="true"
          >
            <circle cx="17" cy="17" r="7.5" />
            <ellipse cx="17" cy="17" rx="15" ry="5.5" transform="rotate(-24 17 17)" />
            <circle className="brand__moon" cx="29" cy="10.5" r="2.2" />
          </svg>
          <h1>{t('app.title')}</h1>
        </div>
        <div className="segmented" role="group" aria-label={t('language.label')}>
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
        <nav className="tab-bar" aria-label={t('select.navLabel')}>
          <span className="tab-bar__item tab-bar__marker" aria-current="page">
            <Icon name="missions" />
            {t('select.title')}
          </span>
          {onStorage && (
            <button type="button" className="tab-bar__item" onClick={onStorage}>
              <Icon name="storage" />
              {t('select.storage')}
            </button>
          )}
          {onLeaderboard && (
            <button type="button" className="tab-bar__item" onClick={onLeaderboard}>
              <Icon name="leaderboard" />
              {t('select.leaderboard')}
            </button>
          )}
          {onAchievements && (
            <button type="button" className="tab-bar__item" onClick={onAchievements}>
              <Icon name="achievements" />
              {t('select.achievements')}
            </button>
          )}
          <button type="button" className="tab-bar__item" onClick={onSettings}>
            <Icon name="settings" />
            {t('select.settings')}
          </button>
        </nav>
      </header>
      {regions && onRegionChange && (
        <RegionTabs regions={regions} onRegionChange={onRegionChange} />
      )}
      {campaign && <CampaignSummary campaign={campaign} />}
      <div className="level-grid">
        {cards.map((card) => (
          <LevelCard key={card.levelId} card={card} onPlay={onPlay} onInfo={onInfo} />
        ))}
      </div>
      {onReplayIntro && (
        <div className="level-select__end">
          <button type="button" className="button button--quiet" onClick={onReplayIntro}>
            <Icon name="replay" />
            {t('select.replayIntro')}
          </button>
          {onReplayOutro && (
            <button type="button" className="button button--quiet" onClick={onReplayOutro}>
              <Icon name="replay" />
              {t('select.replayEnding')}
            </button>
          )}
          {onReplayFinal && (
            <button type="button" className="button button--quiet" onClick={onReplayFinal}>
              <Icon name="replay" />
              {t('select.replayFinal')}
            </button>
          )}
        </div>
      )}
    </main>
  );
}

import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ACHIEVEMENTS } from '../../content/achievements';
import { levelById } from '../../content/levels';
import type { WorldType } from '../../content/types';
import { WORLD_ICONS } from '../../content/worlds';
import { CONSTANTS } from '../../core/constants';
import { CinematicLoading } from '../../intro/CinematicLoading';
import { createNewSave, type Save } from '../../meta/save';
import { AchievementShield } from '../../ui/AchievementShield';
import { AchievementsScreen } from '../../ui/AchievementsScreen';
import { AchievementToasts } from '../../ui/AchievementToasts';
import { BriefingScreen } from '../../ui/BriefingScreen';
import { ControlsHelp } from '../../ui/ControlsHelp';
import { Icon, ICON_NAMES } from '../../ui/Icon';
import { LeaderboardScreen } from '../../ui/LeaderboardScreen';
import { LevelSelectScreen } from '../../ui/LevelSelectScreen';
import { Notices } from '../../ui/Notices';
import { PauseMenu } from '../../ui/PauseMenu';
import { PlanetDossier } from '../../ui/PlanetDossier';
import { PlanetOrb } from '../../ui/PlanetOrb';
import { ResultScreen } from '../../ui/ResultScreen';
import { ScoreSummary } from '../../ui/ScoreSummary';
import { SettingsScreen } from '../../ui/SettingsScreen';
import { Stars } from '../../ui/Stars';
import { StorageScreen } from '../../ui/StorageScreen';
import type { CompleteSummaryView } from '../../ui/view-types';
import { briefingView, campaignView, dossierView, levelCards } from '../viewmodels/levels';
import { achievementsView, leaderboardView } from '../viewmodels/score';
import { loadoutView, storageView } from '../viewmodels/storage';
import './style-guide.css';

const COLOR_TOKENS = [
  '--color-bg',
  '--color-surface',
  '--color-surface-2',
  '--color-surface-3',
  '--color-line',
  '--color-border',
  '--color-text',
  '--color-muted',
  '--color-accent',
  '--color-accent-text',
  '--color-accent-soft',
  '--color-star-fill',
  '--color-star-stroke',
  '--color-success',
  '--color-danger',
  '--color-xaugork-soft',
  '--color-scrim',
  '--color-locked-1',
  '--color-locked-2',
  '--color-locked-3',
  '--color-sky-glow',
];
const FONT_TOKENS = ['--font-display', '--font-body', '--font-mono'];
const THEMES = ['dark', 'light'] as const;
const LANGUAGES = [
  ['en', 'English'],
  ['es', 'Español'],
] as const;
const noop = () => undefined;

/** Set before rendering, because the swatches read the theme as they render. */
function applyTheme(theme: 'dark' | 'light') {
  document.documentElement.dataset.theme = theme;
  return theme;
}

/** A made-up save, which only ever passes through the real viewmodels. */
const DEMO_SAVE: Save = {
  ...createNewSave({ language: 'en', theme: 'dark' }),
  tools: ['turbines', 'laser'],
  levels: {
    1: { completions: 3, bestScore: 2480, bestTime: 71, stars: 3 },
    2: { completions: 1, bestScore: 1930, bestTime: 96, stars: 2 },
    3: { completions: 2, bestScore: 3120, bestTime: 118, stars: 3 },
    4: { completions: 1, bestScore: 1210, bestTime: 142, stars: 1 },
    5: { completions: 1, bestScore: 1760, bestTime: 133, stars: 2 },
  },
  storage: {
    minerals: { verdanite: 3, ferrumite: 2 },
    modules: ['fuel_tank_1', 'gyro', 'battery_1', 'shocks'],
    itemsCollected: [],
  },
  loadout: ['gyro'],
  topRuns: [
    { score: 3120, levelId: 3, time: 118, date: '2026-10-12', player: 'Explorer' },
    { score: 2480, levelId: 1, time: 71, date: '2026-10-08', player: 'Explorer' },
  ],
  achievements: {
    first_steps: '2026-10-08',
    feather: '2026-10-09',
    all_stars: '2026-10-12',
    boost: '2026-10-21',
  },
};

const DEMO_SUMMARY: CompleteSummaryView = {
  rows: [
    { key: 'base', value: 0, points: 1000 },
    { key: 'minerals', value: 2, points: 400 },
    { key: 'fuel', value: 34, points: 340 },
  ],
  total: 1740,
  stars: 2,
  records: { score: true, time: false, stars: true, topRank: 2 },
  minerals: [{ kind: 'verdanite', amount: 2 }],
  modules: ['gyro'],
  achievements: ['feather'],
  tools: ['laser'],
};

const COMPLETE = {
  kind: 'complete',
  collected: 2,
  required: 2,
  seconds: 96,
  hp: 3,
  fuelPercent: 34,
  itemsLost: 0,
} as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="style-guide__section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** A box that fixed and absolute screens treat as their whole window. */
function Stage({
  label,
  height,
  children,
}: {
  label: string;
  height: number;
  children: ReactNode;
}) {
  return (
    <figure className="style-guide__figure">
      <figcaption>{label}</figcaption>
      <div className="style-guide__stage" style={{ height }}>
        {children}
      </div>
    </figure>
  );
}

/** Reads the stylesheet, so that the guide never holds a copy of a value. */
function Swatch({ token }: { token: string }) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return (
    <li className="style-guide__swatch" data-token={token}>
      <span className="style-guide__chip" style={{ background: `var(${token})` }} />
      <code>{token}</code>
      <small>{value}</small>
    </li>
  );
}

/** Spec 11.2. Open with /?styleguide on a development build. */
export function StyleGuide() {
  const { i18n, t } = useTranslation();
  const [theme, setTheme] = useState(() => applyTheme('dark'));
  const language = i18n.language === 'es' ? 'es' : 'en';
  const save = DEMO_SAVE;
  const level = levelById(6);
  const cards = levelCards(save);
  const shownCards = [cards[0]!, cards[1]!, cards[5]!, cards[6]!];

  // Its dialogs ask for the focus as they mount, which would scroll the page to the last one.
  useEffect(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="style-guide">
      <header className="style-guide__bar">
        <h1>Style guide</h1>
        <div className="style-guide__switches">
          <div className="segmented" role="group">
            {THEMES.map((code) => (
              <button
                key={code}
                type="button"
                aria-label={`Guide theme: ${code === 'dark' ? 'Dark' : 'Light'}`}
                aria-pressed={code === theme}
                onClick={() => setTheme(applyTheme(code))}
              >
                <Icon name={code} size={18} />
              </button>
            ))}
          </div>
          <div className="segmented" role="group">
            {LANGUAGES.map(([code, name]) => (
              <button
                key={code}
                type="button"
                aria-label={`Guide language: ${name}`}
                aria-pressed={code === language}
                onClick={() => void i18n.changeLanguage(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      <Section title="Tokens">
        <ul className="style-guide__grid">
          {COLOR_TOKENS.map((token) => (
            <Swatch key={token} token={token} />
          ))}
        </ul>
        <p className="style-guide__shadow" data-token="--shadow-dialog">
          <code>--shadow-dialog</code>
        </p>
      </Section>

      <Section title="Type">
        <ul className="style-guide__type">
          {FONT_TOKENS.map((token) => (
            <li key={token} data-token={token} style={{ fontFamily: `var(${token})` }}>
              <code>{token}</code>
              <span>Explorador Espacial 3D · ñ á é í ó ú ¿? · XR-12d · 2480</span>
            </li>
          ))}
        </ul>
        <p className="eyebrow">Eyebrow</p>
      </Section>

      <Section title="Icons">
        <ul className="style-guide__icons">
          {ICON_NAMES.map((name) => (
            <li key={name} data-icon={name}>
              <Icon name={name} size={24} />
              <small>{name}</small>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Controls">
        <div className="style-guide__row">
          <button type="button" className="button button--primary">
            <Icon name="play" />
            Primary
          </button>
          <button type="button" className="button">
            Default
          </button>
          <button type="button" className="button button--quiet">
            Quiet
          </button>
          <button type="button" className="button button--danger">
            Danger
          </button>
          <button type="button" className="button button--danger-fill">
            Danger fill
          </button>
          <button type="button" className="button" disabled>
            Disabled
          </button>
          <button type="button" className="button button--primary button--large">
            Large
          </button>
        </div>
        <div className="style-guide__row">
          <Stars count={0} />
          <Stars count={1} />
          <Stars count={2} />
          <Stars count={3} />
          <Stars count={2} size={46} />
        </div>
        <div className="progress-bar style-guide__bar-sample" aria-hidden="true">
          <i style={{ width: '40%' }} />
        </div>
      </Section>

      <Section title="Planet orbs">
        <ul className="style-guide__worlds" data-orbs>
          {(Object.keys(WORLD_ICONS) as WorldType[]).map((world) => (
            <li key={world}>
              <PlanetOrb worldType={world} size={84} />
              <small>{world}</small>
            </li>
          ))}
        </ul>
        <div className="style-guide__row">
          <PlanetOrb locked size={84} />
          <PlanetOrb size={84} />
        </div>
      </Section>

      <Section title="Achievement shields">
        <div className="style-guide__row" data-shield-states>
          <AchievementShield id="first_steps" state="earned" size={88} />
          <AchievementShield id="feather" state="earned" size={88} />
          <AchievementShield id="all_stars" state="earned" size={88} />
          <AchievementShield id="feather" state="locked" size={88} />
          <AchievementShield id="hopper" state="hidden" size={88} />
        </div>
        <ul className="style-guide__worlds">
          {ACHIEVEMENTS.map(({ id }) => (
            <li key={id} data-shield={id}>
              <AchievementShield id={id} state="earned" size={64} />
              <small>{id}</small>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Pieces">
        <div className="style-guide__night night">
          <ScoreSummary summary={DEMO_SUMMARY} />
        </div>
        <Notices storageAvailable={false} saveWarnings={['demo']} />
        <Stage label="Toast" height={120}>
          <AchievementToasts toasts={[{ key: 1, id: 'all_stars' }]} />
        </Stage>
      </Section>

      <Section title="Level selector">
        <Stage label="LevelSelectScreen" height={720}>
          <LevelSelectScreen
            cards={shownCards}
            campaign={campaignView(save)}
            language={language}
            onPlay={noop}
            onInfo={noop}
            onSettings={noop}
            onStorage={noop}
            onLeaderboard={noop}
            onAchievements={noop}
            onReplayIntro={noop}
            onLanguageChange={noop}
          />
        </Stage>
        <Stage label="LevelSelectScreen · Region II tabs (spec 18.2)" height={720}>
          <LevelSelectScreen
            cards={levelCards(save, 2).slice(0, 4)}
            campaign={campaignView(save, 2)}
            regions={[
              { region: 1, selected: false },
              { region: 2, selected: true },
            ]}
            onRegionChange={noop}
            language={language}
            onPlay={noop}
            onInfo={noop}
            onSettings={noop}
            onLanguageChange={noop}
          />
        </Stage>
      </Section>

      <Section title="Briefing">
        <Stage label="BriefingScreen" height={720}>
          <BriefingScreen
            view={{ ...briefingView(level, save.tools, CONSTANTS), slug: level.slug }}
            worldType={level.worldType}
            loadout={loadoutView(save, level, save.loadout)}
            onLaunch={noop}
            onBack={noop}
          />
        </Stage>
      </Section>

      <Section title="Menu dialogs">
        <Stage label="SettingsScreen" height={820}>
          <SettingsScreen
            language={language}
            theme={theme}
            playerName="Explorer"
            musicVolume={0.7}
            sfxVolume={0.85}
            quality="medium"
            reducedFlash={false}
            onLanguageChange={noop}
            onThemeChange={noop}
            onReset={noop}
            onClose={noop}
          />
        </Stage>
        <Stage label="StorageScreen, with no previews here" height={760}>
          <StorageScreen view={storageView(save)} previews={{}} onClose={noop} />
        </Stage>
        <Stage label="LeaderboardScreen" height={760}>
          <LeaderboardScreen view={leaderboardView(save)} onClose={noop} />
        </Stage>
        <Stage label="AchievementsScreen" height={1100}>
          <AchievementsScreen view={achievementsView(save)} onClose={noop} />
        </Stage>
        <Stage label="PlanetDossier" height={860}>
          <PlanetDossier view={dossierView(save, 3)} onClose={noop} />
        </Stage>
      </Section>

      <Section title={`Overlays over the mission: ${t('pause.title')}`}>
        <Stage label="PauseMenu" height={460}>
          <PauseMenu onContinue={noop} onRestart={noop} onExit={noop} onHelp={noop} />
        </Stage>
        <Stage label="ControlsHelp" height={620}>
          <ControlsHelp onClose={noop} />
        </Stage>
        <Stage label="ResultScreen, complete" height={940}>
          <ResultScreen
            view={COMPLETE}
            summary={DEMO_SUMMARY}
            onRestart={noop}
            onExit={noop}
            onNext={noop}
          />
        </Stage>
        <Stage label="ResultScreen, failed" height={460}>
          <ResultScreen
            view={{ kind: 'failed', cause: 'crash', mineralsLost: 2, itemsLost: 1 }}
            onRestart={noop}
            onExit={noop}
          />
        </Stage>
        <Stage label="ResultScreen, failed with a checkpoint" height={460}>
          <ResultScreen
            view={{ kind: 'failed', cause: 'meteor', mineralsLost: 1, itemsLost: 0 }}
            onRestart={noop}
            onRetry={noop}
            onExit={noop}
          />
        </Stage>
        <Stage label="ResultScreen, aborted" height={420}>
          <ResultScreen
            view={{ kind: 'aborted', collected: 1, required: 2, itemsLost: 1 }}
            onRestart={noop}
            onExit={noop}
          />
        </Stage>
      </Section>

      <Section title="Story">
        <Stage label="CinematicLoading, over the dark picture (D-68)" height={260}>
          <div className="cinematic" aria-hidden="true" />
          <CinematicLoading phrase="thrusters" progress={0.6} />
        </Stage>
      </Section>
    </div>
  );
}

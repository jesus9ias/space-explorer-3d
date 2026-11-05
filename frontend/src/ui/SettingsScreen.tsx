import { useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES, type Language } from '../content/language';
import { QUALITY_LEVELS, type QualityLevel } from '../content/quality';
import { PLAYER_NAME_MAX } from '../content/scoring';

const THEMES = ['light', 'dark'] as const;
type Theme = (typeof THEMES)[number];

const PERCENT = 100;

function VolumeSlider({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  onChange?: ((volume: number) => void) | undefined;
}) {
  return (
    <div className="volume-slider">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={0}
        max={PERCENT}
        value={Math.round(value * PERCENT)}
        onChange={(event) => onChange?.(Number(event.target.value) / PERCENT)}
      />
    </div>
  );
}

interface SettingsScreenProps {
  language: Language;
  theme: Theme;
  playerName?: string;
  musicVolume?: number;
  sfxVolume?: number;
  quality?: QualityLevel;
  reducedFlash?: boolean;
  onReducedFlashChange?: (on: boolean) => void;
  onMusicVolumeChange?: (volume: number) => void;
  onSfxVolumeChange?: (volume: number) => void;
  onQualityChange?: (quality: QualityLevel) => void;
  onPlayerNameChange?: (name: string) => void;
  onLanguageChange(language: Language): void;
  onThemeChange(theme: Theme): void;
  onReset(): void;
  onClose(): void;
}

export function SettingsScreen({
  language,
  theme,
  playerName,
  musicVolume,
  sfxVolume,
  quality,
  reducedFlash,
  onReducedFlashChange,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onQualityChange,
  onPlayerNameChange,
  onLanguageChange,
  onThemeChange,
  onReset,
  onClose,
}: SettingsScreenProps) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  // What is being typed, which may not be a valid name yet.
  const [nameDraft, setNameDraft] = useState(playerName ?? '');
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
  };

  return (
    <div className="dialog-backdrop">
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onKeyDown={onKeyDown}
      >
        <h2 id="settings-title">{t('settings.title')}</h2>

        <h3>{t('settings.language')}</h3>
        <div className="language-switch" role="group" aria-label={t('settings.language')}>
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

        <h3>{t('settings.theme')}</h3>
        <div className="language-switch" role="group" aria-label={t('settings.theme')}>
          {THEMES.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={code === theme}
              onClick={() => onThemeChange(code)}
            >
              {t(`settings.${code}`)}
            </button>
          ))}
        </div>

        {playerName !== undefined && (
          <>
            <h3>
              <label htmlFor="settings-player-name">{t('settings.playerName')}</label>
            </h3>
            <input
              id="settings-player-name"
              className="text-input"
              type="text"
              maxLength={PLAYER_NAME_MAX}
              value={nameDraft}
              onChange={(event) => {
                setNameDraft(event.target.value);
                onPlayerNameChange?.(event.target.value);
              }}
              onBlur={() => setNameDraft(playerName)}
            />
          </>
        )}

        {musicVolume !== undefined && sfxVolume !== undefined && (
          <>
            <h3>{t('settings.sound')}</h3>
            <VolumeSlider
              id="settings-music"
              label={t('settings.music')}
              value={musicVolume}
              onChange={onMusicVolumeChange}
            />
            <VolumeSlider
              id="settings-effects"
              label={t('settings.effects')}
              value={sfxVolume}
              onChange={onSfxVolumeChange}
            />
          </>
        )}

        {quality !== undefined && (
          <>
            <h3>{t('settings.quality')}</h3>
            <div className="language-switch" role="group" aria-label={t('settings.quality')}>
              {QUALITY_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={level === quality}
                  onClick={() => onQualityChange?.(level)}
                >
                  {t(`settings.quality_${level}`)}
                </button>
              ))}
            </div>
          </>
        )}

        {reducedFlash !== undefined && (
          <>
            <h3>{t('settings.accessibility')}</h3>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={reducedFlash}
                onChange={(event) => onReducedFlashChange?.(event.target.checked)}
              />
              {t('settings.reducedFlash')}
            </label>
          </>
        )}

        <h3>{t('settings.reset')}</h3>
        {confirming ? (
          <div role="alert">
            <p>{t('settings.resetConfirm')}</p>
            <div className="dialog__actions">
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setConfirming(false);
                }}
              >
                {t('settings.resetYes')}
              </button>
              <button type="button" autoFocus onClick={() => setConfirming(false)}>
                {t('settings.resetNo')}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)}>
            {t('settings.reset')}
          </button>
        )}

        <div className="dialog__actions">
          <button type="button" autoFocus onClick={onClose}>
            {t('settings.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

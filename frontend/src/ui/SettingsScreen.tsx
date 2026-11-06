import { useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES, type Language } from '../content/language';
import { QUALITY_LEVELS, type QualityLevel } from '../content/quality';
import { PLAYER_NAME_MAX } from '../content/scoring';
import { Icon } from './Icon';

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
      <div className="volume-slider__head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{Math.round(value * PERCENT)}</output>
      </div>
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

        <div className="settings-grid">
          <section className="settings-group">
            <h3>{t('settings.language')}</h3>
            <div className="segmented" role="group" aria-label={t('settings.language')}>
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
          </section>

          <section className="settings-group">
            <h3>{t('settings.theme')}</h3>
            <div className="segmented" role="group" aria-label={t('settings.theme')}>
              {THEMES.map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={code === theme}
                  onClick={() => onThemeChange(code)}
                >
                  <Icon name={code} size={18} />
                  {t(`settings.${code}`)}
                </button>
              ))}
            </div>
          </section>

          {playerName !== undefined && (
            <section className="settings-group">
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
            </section>
          )}

          {quality !== undefined && (
            <section className="settings-group">
              <h3>{t('settings.quality')}</h3>
              <div className="segmented" role="group" aria-label={t('settings.quality')}>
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
            </section>
          )}

          {musicVolume !== undefined && sfxVolume !== undefined && (
            <section className="settings-group settings-group--full">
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
            </section>
          )}

          {reducedFlash !== undefined && (
            <section className="settings-group settings-group--full">
              <h3>{t('settings.accessibility')}</h3>
              <label className="switch-row">
                {t('settings.reducedFlash')}
                <input
                  className="switch"
                  type="checkbox"
                  checked={reducedFlash}
                  onChange={(event) => onReducedFlashChange?.(event.target.checked)}
                />
              </label>
            </section>
          )}

          <section className="danger-row settings-group--full">
            {confirming ? (
              <div role="alert">
                <h3>{t('settings.reset')}</h3>
                <p>{t('settings.resetConfirm')}</p>
                <div className="dialog__actions">
                  <button
                    type="button"
                    className="button button--danger-fill"
                    onClick={() => {
                      onReset();
                      setConfirming(false);
                    }}
                  >
                    {t('settings.resetYes')}
                  </button>
                  <button
                    type="button"
                    className="button"
                    autoFocus
                    onClick={() => setConfirming(false)}
                  >
                    {t('settings.resetNo')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h3>{t('settings.reset')}</h3>
                  <p>{t('settings.resetHelp')}</p>
                </div>
                <button
                  type="button"
                  className="button button--danger"
                  onClick={() => setConfirming(true)}
                >
                  <Icon name="trash" size={18} />
                  {t('settings.reset')}
                </button>
              </>
            )}
          </section>
        </div>

        <div className="dialog__actions">
          <button type="button" className="button button--primary" autoFocus onClick={onClose}>
            {t('settings.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

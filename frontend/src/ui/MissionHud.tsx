import { useTranslation } from 'react-i18next';
import type {
  CompassView,
  HudView,
  MineralEchoView,
  PlanetHudView,
  SignalView,
  WarlordHudView,
} from './view-types';

function Gauge({
  label,
  percent,
  kind,
  markPercent,
  markTitle,
}: {
  label: string;
  percent: number;
  kind: string;
  markPercent?: number;
  markTitle?: string;
}) {
  return (
    <div className="gauge">
      <span>{label}</span>
      <div
        className="gauge-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className={`gauge-fill gauge-fill--${kind}`} style={{ width: `${percent}%` }} />
        {markPercent !== undefined && (
          <div className="gauge-mark" title={markTitle} style={{ left: `${markPercent}%` }} />
        )}
      </div>
    </div>
  );
}

function Arrow({ degrees }: { degrees: number }) {
  return (
    <span className="hud-arrow" aria-hidden="true" style={{ transform: `rotate(${degrees}deg)` }}>
      ➜
    </span>
  );
}

function Compass({ compass }: { compass: CompassView }) {
  const { t } = useTranslation();
  if (!compass) return null;
  if (compass.kind === 'use-radar') return <div className="hud-box">{t('hud.compassRadar')}</div>;
  if (compass.kind === 'escape') {
    return <div className="hud-box">{t('hud.compassEscape', { metres: compass.metresLeft })}</div>;
  }
  return (
    <div className="hud-box">
      <Arrow degrees={compass.angleDegrees} />
      <div>
        {t('hud.compassMineral', {
          distance: compass.distance,
          site: t(`site.${compass.siteType}`),
        })}
      </div>
      {compass.held && <div>{t('hud.heldByCarrier')}</div>}
    </div>
  );
}

function Signal({ signal }: { signal: SignalView }) {
  const { t } = useTranslation();
  if (signal.kind === 'located') {
    return (
      <div className="hud-box">
        <Arrow degrees={signal.angleDegrees} />
        <div>
          {t('hud.signalLocated', {
            distance: signal.distance,
            site: t(`site.${signal.siteType}`),
          })}
        </div>
        {!signal.reachable && <div>{t('hud.signalNeedsTool')}</div>}
      </div>
    );
  }
  if (signal.kind === 'unknown') {
    const keys = { weak: 'hud.signalWeak', strong: 'hud.signalStrong' };
    return (
      <div className="hud-box">
        {signal.angleDegrees !== null && <Arrow degrees={signal.angleDegrees} />}
        <div>{t(signal.reading ? keys[signal.reading] : 'hud.signalUnknown')}</div>
      </div>
    );
  }
  return (
    <div className="hud-box">
      {t(signal.kind === 'none' ? 'hud.signalNone' : 'hud.signalRecovered')}
    </div>
  );
}

function MineralEcho({ echo }: { echo: MineralEchoView }) {
  const { t } = useTranslation();
  return (
    <div className="hud-box">
      {echo.angleDegrees !== null && <Arrow degrees={echo.angleDegrees} />}
      <div>{t('hud.mineralEcho', { metres: echo.metres })}</div>
    </div>
  );
}

function PlanetPanel({ planet }: { planet: PlanetHudView }) {
  const { t } = useTranslation();
  const impactKey = planet.impactSafe ? 'hud.impactSafe' : 'hud.impactUnsafe';
  return (
    <>
      <div>{t('hud.altitude', { value: planet.altitude })}</div>
      <div>{t('hud.verticalSpeed', { value: planet.verticalSpeed })}</div>
      <div className={planet.impactSafe ? 'hud-safe' : 'hud-unsafe'}>
        {t(impactKey, { value: planet.impactSpeed, limit: planet.safeImpact })}
      </div>
      <div>{t('hud.gravity', { value: planet.gravity })}</div>
      <div>{t(`hud.${planet.propulsion}`)}</div>
      <Gauge
        label={t('hud.fuel')}
        kind="fuel"
        percent={planet.fuelPercent}
        markPercent={planet.fuelReservePercent}
        markTitle={t('hud.fuelReserve')}
      />
      {planet.batteryPercent !== null && (
        <Gauge label={t('hud.battery')} kind="battery" percent={planet.batteryPercent} />
      )}
      {planet.laserPercent !== null && (
        <Gauge label={t('hud.laser')} kind="laser" percent={planet.laserPercent} />
      )}
      <div>
        {t('hud.minerals', { collected: planet.mineralsCollected, total: planet.mineralsTotal })}
      </div>
      {planet.cargoItems > 0 && <div>{t('hud.cargo', { count: planet.cargoItems })}</div>}
      {planet.combat && planet.combat.relics > 0 && (
        <div>{t('hud.relics', { count: planet.combat.relics })}</div>
      )}
      {planet.combat?.deflector ? (
        <div>{t('hud.deflector', { charges: planet.combat.deflector })}</div>
      ) : null}
    </>
  );
}

/** The Warlord's HP bar and its shield, in words as well (spec 18.11). */
function WarlordBox({ warlord }: { warlord: WarlordHudView }) {
  const { t } = useTranslation();
  return (
    <div className="hud-box hud-box--warlord" data-shield={warlord.shield}>
      <Gauge label={t('hud.warlord')} kind="warlord" percent={warlord.hpPercent} />
      <div>
        {warlord.shield === 'up'
          ? t('hud.shieldUp')
          : t('hud.shieldDown', { seconds: warlord.shieldSeconds })}
      </div>
    </div>
  );
}

export function MissionHud({ view }: { view: HudView }) {
  const { t } = useTranslation();
  const { planet, orbit, prompt } = view;
  return (
    <div className="hud">
      <div className="hud-panel hud-panel--left">
        <div className="hud-hp">{t('hud.hp', { hp: view.hp, max: view.maxHp })}</div>
        {view.shieldCharges > 0 && <div>{t('hud.shield', { charges: view.shieldCharges })}</div>}
        <div>
          {view.planetName} · {t(`phase.${view.phase}`)}
        </div>
        {orbit && (
          <>
            <div>{t('hud.distance', { percent: orbit.progressPercent })}</div>
            {orbit.boosting && <div>{t('hud.boost')}</div>}
          </>
        )}
        {planet && <PlanetPanel planet={planet} />}
      </div>
      {planet && (
        <div className="hud-panel hud-panel--right">
          {planet.wind && (
            <div className="hud-box">
              <Arrow degrees={planet.wind.angleDegrees} />
              <div>{t('hud.wind', { value: planet.wind.strength })}</div>
            </div>
          )}
          <Compass compass={planet.compass} />
          {planet.mineralEcho && <MineralEcho echo={planet.mineralEcho} />}
          {planet.signal && <Signal signal={planet.signal} />}
          {planet.combat?.target && (
            <div className="hud-box hud-box--target">
              {t('hud.target', {
                kind: t(`alien.${planet.combat.target.kind}`),
                percent: planet.combat.target.hpPercent,
                distance: planet.combat.target.distance,
              })}
            </div>
          )}
          {planet.combat?.warlord && <WarlordBox warlord={planet.combat.warlord} />}
          {planet.combat?.lockedOn && (
            <div className="hud-box hud-box--warning" role="alert">
              {t('hud.lockedOn')}
            </div>
          )}
          {planet.weather?.strike && (
            <div className="hud-box hud-box--warning" role="alert">
              <Arrow degrees={planet.weather.strike.angleDegrees} />
              <div>{t('hud.strikeWarning', { distance: planet.weather.strike.distance })}</div>
            </div>
          )}
          {planet.weather?.faultSeconds !== null && planet.weather?.faultSeconds !== undefined && (
            <div className="hud-box hud-box--warning" role="alert">
              {t('hud.engineFault', { seconds: planet.weather.faultSeconds })}
            </div>
          )}
        </div>
      )}
      {prompt && <div className="hud-prompt">{t(`prompt.${prompt.key}`, prompt.params)}</div>}
    </div>
  );
}

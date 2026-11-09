import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import type { StrikeTimer } from '../../core/mission/types';
import { groundY } from '../../core/terrain/terrain';
import type { Frame, View } from '../frame';

const LIGHTNING_COLOR = 0xbfe4ff;
const METEOR_COLOR = 0xff8a40;
const MARKER_RADIUS = 8;
const MARKER_PULSE_RATE = 6;
const BOLT_HEIGHT = 500;
const BOLT_RADIUS = 0.5;
const BOLT_SECONDS = 0.16;
const FLASH_SECONDS = 0.3;
const METEOR_FALL_SECONDS = 1.2;
const METEOR_SIZE = 2;
const METEOR_START_HEIGHT = 450;
const MARKER_LIFT = 0.15;

function createMarker(color: number): THREE.Mesh {
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(MARKER_RADIUS * 0.75, MARKER_RADIUS, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  return marker;
}

interface StrikeSlot {
  marker: THREE.Mesh;
  flash: THREE.Mesh;
  flashTime: number;
}

/**
 * Strike markers, lightning bolts and falling meteors (spec 18.11). It only draws what
 * the simulation says: no rule lives here (spec 3.5).
 */
export function createWeatherView(level: LevelConfig, scene: THREE.Scene): View {
  if (!level.weather?.lightning && !level.weather?.meteors) {
    return { update() {} };
  }

  function createFlash(color: number): THREE.Mesh {
    const flash = new THREE.Mesh(
      new THREE.CircleGeometry(MARKER_RADIUS, 32),
      new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide }),
    );
    flash.rotation.x = -Math.PI / 2;
    flash.visible = false;
    scene.add(flash);
    return flash;
  }

  const lightning: StrikeSlot = {
    marker: createMarker(LIGHTNING_COLOR),
    flash: createFlash(LIGHTNING_COLOR),
    flashTime: 0,
  };
  const meteors: StrikeSlot = {
    marker: createMarker(METEOR_COLOR),
    flash: createFlash(METEOR_COLOR),
    flashTime: 0,
  };
  scene.add(lightning.marker, meteors.marker);

  const bolt = new THREE.Mesh(
    new THREE.CylinderGeometry(BOLT_RADIUS, BOLT_RADIUS * 0.3, BOLT_HEIGHT, 5),
    new THREE.MeshBasicMaterial({ color: LIGHTNING_COLOR }),
  );
  bolt.visible = false;
  scene.add(bolt);
  let boltTime = 0;

  const rock = new THREE.Mesh(
    new THREE.IcosahedronGeometry(METEOR_SIZE, 0),
    new THREE.MeshStandardMaterial({
      color: 0x5a4336,
      emissive: METEOR_COLOR,
      emissiveIntensity: 1.2,
      roughness: 1,
    }),
  );
  rock.visible = false;
  scene.add(rock);

  const floor = (frame: Frame, x: number, z: number) => groundY(level, frame.state.craters, x, z);

  function placeMarker(slot: StrikeSlot, frame: Frame, timer: StrikeTimer | null): void {
    const warning = timer?.warning ?? null;
    const shown = frame.onPlanet && frame.terrainFade > 0;
    slot.marker.visible = shown && warning !== null;
    if (warning && slot.marker.visible) {
      slot.marker.position.set(
        warning.x,
        floor(frame, warning.x, warning.z) + MARKER_LIFT,
        warning.z,
      );
      const material = slot.marker.material as THREE.MeshBasicMaterial;
      material.opacity = 0.55 + 0.45 * Math.sin(warning.timeLeft * MARKER_PULSE_RATE);
    }
    slot.flashTime = Math.max(0, slot.flashTime - frame.seconds);
    slot.flash.visible = shown && slot.flashTime > 0;
    if (slot.flash.visible) {
      const material = slot.flash.material as THREE.MeshBasicMaterial;
      material.opacity = slot.flashTime / FLASH_SECONDS;
    }
  }

  return {
    update(frame) {
      const { weather } = frame.state;
      const shown = frame.onPlanet && frame.terrainFade > 0;
      placeMarker(lightning, frame, weather.lightning);
      placeMarker(meteors, frame, weather.meteors);

      boltTime = Math.max(0, boltTime - frame.seconds);
      bolt.visible = shown && boltTime > 0;

      // The rock falls through the last stretch of its warning, to land on time.
      const warning = weather.meteors?.warning ?? null;
      rock.visible = shown && warning !== null && warning.timeLeft <= METEOR_FALL_SECONDS;
      if (warning && rock.visible) {
        const t = 1 - warning.timeLeft / METEOR_FALL_SECONDS;
        const ground = floor(frame, warning.x, warning.z);
        rock.position.set(warning.x, ground + METEOR_START_HEIGHT * (1 - t * t), warning.z);
        rock.rotation.x += 3 * frame.seconds;
        rock.rotation.z += 2 * frame.seconds;
      }
    },
    onEvents(events, frame) {
      for (const event of events) {
        if (event.type === 'LightningStrike') {
          boltTime = BOLT_SECONDS;
          lightning.flashTime = FLASH_SECONDS;
          const ground = floor(frame, event.x, event.z);
          bolt.position.set(event.x, ground + BOLT_HEIGHT / 2, event.z);
          lightning.flash.position.set(event.x, ground + MARKER_LIFT, event.z);
        }
        if (event.type === 'MeteorImpact') {
          meteors.flashTime = FLASH_SECONDS;
          meteors.flash.position.set(
            event.x,
            floor(frame, event.x, event.z) + MARKER_LIFT,
            event.z,
          );
        }
      }
    },
    reset() {
      boltTime = 0;
      lightning.flashTime = 0;
      meteors.flashTime = 0;
    },
  };
}

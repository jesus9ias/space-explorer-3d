import {
  CROSSFADE_SECONDS,
  CUE_IDS,
  cueUrl,
  LOOP_FADE_SECONDS,
  LOOP_GAIN_STEP,
  LOOP_IDS,
  loopUrl,
  STING_FADE_SECONDS,
  stingUrl,
  trackUrl,
  type LoopId,
  type StingId,
} from '../../content/audio';
import type { TrackId } from '../../content/types';
import type { Cue, LoopLevels } from './cues';

/** A decoded sound. Only the engine knows what is inside. */
export type AudioSound = unknown;
export type AudioBus = 'music' | 'sfx';
export type SuspendReason = 'pause' | 'focus';

/** What the director needs from Web Audio. It keeps all the decisions out of the browser. */
export interface AudioEngine {
  /** Never rejects: a missing or undecodable file gives null. */
  load(url: string): Promise<AudioSound | null>;
  startMusic(sound: AudioSound, fadeSeconds: number): void;
  stopMusic(fadeSeconds: number): void;
  playOnce(sound: AudioSound, bus: AudioBus, rate: number): void;
  startLoop(id: LoopId, sound: AudioSound, gain: number, fadeSeconds: number): void;
  setLoopGain(id: LoopId, gain: number, fadeSeconds: number): void;
  stopLoop(id: LoopId, fadeSeconds: number): void;
  setBusVolume(bus: AudioBus, volume: number): void;
  setLowPass(on: boolean): void;
  suspend(): void;
  resume(): void;
  state(): string;
  /** How loud the output is right now, from 0 to 1. */
  level(): number;
}

export interface AudioSnapshot {
  track: TrackId | null;
  loops: LoopId[];
  suspended: boolean;
  engine: string;
  level: number;
  musicVolume: number;
  sfxVolume: number;
  cuesPlayed: number;
}

export interface AudioDirector {
  /** Call from a user gesture: browsers block sound without one. */
  unlock(): void;
  playTrack(track: TrackId | null): void;
  playSting(sting: StingId): void;
  playCue(cue: Cue): void;
  setLoops(levels: LoopLevels): void;
  setLowPass(on: boolean): void;
  setVolumes(music: number, sfx: number): void;
  setSuspended(reason: SuspendReason, on: boolean): void;
  uiClick(): void;
  uiBack(): void;
  snapshot(): AudioSnapshot;
}

/** Plays what the game asks for. It never fails: with no sound available, the game runs silent. */
export function createAudioDirector(createEngine: () => AudioEngine): AudioDirector {
  let engine: AudioEngine | null = null;
  let unlocked = false;
  const sounds = new Map<string, Promise<AudioSound | null>>();

  let wantedTrack: TrackId | null = null;
  let startedTrack: TrackId | null = null;
  let wantedLoops: LoopLevels = {};
  const startedLoops = new Map<LoopId, number>();
  const loadingLoops = new Set<LoopId>();
  let lowPass = false;
  let musicVolume = 1;
  let sfxVolume = 1;
  const suspendReasons = new Set<SuspendReason>();
  let cuesPlayed = 0;
  let backThisPress = false;

  const load = (url: string): Promise<AudioSound | null> => {
    if (!engine) return Promise.resolve(null);
    let sound = sounds.get(url);
    if (!sound) {
      sound = engine.load(url);
      sounds.set(url, sound);
    }
    return sound;
  };

  function applyTrack(): void {
    if (!engine || wantedTrack === startedTrack) return;
    if (startedTrack !== null && wantedTrack === null) engine.stopMusic(CROSSFADE_SECONDS);
    startedTrack = null;
    const track = wantedTrack;
    if (track === null) return;
    void load(trackUrl(track)).then((sound) => {
      if (!engine || sound === null || wantedTrack !== track || startedTrack === track) return;
      engine.startMusic(sound, CROSSFADE_SECONDS);
      startedTrack = track;
    });
  }

  function startLoop(id: LoopId): void {
    if (loadingLoops.has(id)) return;
    loadingLoops.add(id);
    void load(loopUrl(id)).then((sound) => {
      loadingLoops.delete(id);
      const gain = wantedLoops[id];
      if (!engine || sound === null || gain === undefined) return;
      engine.startLoop(id, sound, gain, LOOP_FADE_SECONDS);
      startedLoops.set(id, gain);
    });
  }

  function applyLoops(): void {
    if (!engine) return;
    for (const [id] of startedLoops) {
      if (wantedLoops[id] === undefined) {
        engine.stopLoop(id, LOOP_FADE_SECONDS);
        startedLoops.delete(id);
      }
    }
    for (const id of LOOP_IDS) {
      const gain = wantedLoops[id];
      if (gain === undefined) continue;
      const current = startedLoops.get(id);
      if (current === undefined) {
        startLoop(id);
      } else if (Math.abs(current - gain) >= LOOP_GAIN_STEP) {
        engine.setLoopGain(id, gain, LOOP_FADE_SECONDS);
        startedLoops.set(id, gain);
      }
    }
  }

  const playable = () => engine !== null && suspendReasons.size === 0;

  const director: AudioDirector = {
    unlock() {
      if (unlocked) {
        // A browser may refuse the first gesture, as a phone does with the start of a touch.
        if (engine && suspendReasons.size === 0 && engine.state() === 'suspended') engine.resume();
        return;
      }
      unlocked = true;
      try {
        engine = createEngine();
      } catch {
        engine = null;
        return;
      }
      engine.setBusVolume('music', musicVolume);
      engine.setBusVolume('sfx', sfxVolume);
      if (lowPass) engine.setLowPass(true);
      if (suspendReasons.size > 0) engine.suspend();
      // Effects are small, and must not wait for a file the first time they sound.
      for (const id of CUE_IDS) void load(cueUrl(id));
      for (const id of LOOP_IDS) void load(loopUrl(id));
      applyTrack();
      applyLoops();
    },
    playTrack(track) {
      wantedTrack = track;
      applyTrack();
    },
    playSting(sting) {
      wantedTrack = null;
      if (engine && startedTrack !== null) engine.stopMusic(STING_FADE_SECONDS);
      startedTrack = null;
      void load(stingUrl(sting)).then((sound) => {
        if (engine && sound !== null) engine.playOnce(sound, 'music', 1);
      });
    },
    playCue({ id, rate }) {
      if (!playable()) return;
      cuesPlayed++;
      void load(cueUrl(id)).then((sound) => {
        if (engine && sound !== null) engine.playOnce(sound, 'sfx', rate);
      });
    },
    setLoops(levels) {
      wantedLoops = levels;
      applyLoops();
    },
    setLowPass(on) {
      if (on === lowPass) return;
      lowPass = on;
      engine?.setLowPass(on);
    },
    setVolumes(music, sfx) {
      musicVolume = music;
      sfxVolume = sfx;
      engine?.setBusVolume('music', music);
      engine?.setBusVolume('sfx', sfx);
    },
    setSuspended(reason, on) {
      const before = suspendReasons.size > 0;
      if (on) suspendReasons.add(reason);
      else suspendReasons.delete(reason);
      const after = suspendReasons.size > 0;
      if (after && !before) engine?.suspend();
      if (!after && before) engine?.resume();
    },
    uiClick() {
      if (!backThisPress) director.playCue({ id: 'ui_click', rate: 1 });
    },
    uiBack() {
      director.playCue({ id: 'ui_back', rate: 1 });
      // The click of this same press arrives after this, in the same task.
      backThisPress = true;
      setTimeout(() => {
        backThisPress = false;
      }, 0);
    },
    snapshot() {
      return {
        track: wantedTrack,
        loops: Object.keys(wantedLoops) as LoopId[],
        suspended: suspendReasons.size > 0,
        engine: engine?.state() ?? 'none',
        level: engine?.level() ?? 0,
        musicVolume,
        sfxVolume,
        cuesPlayed,
      };
    },
  };
  return director;
}

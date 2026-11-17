import { CUTOFF_FADE_SECONDS, OPEN_CUTOFF_HZ, UNDERWATER_CUTOFF_HZ } from '../../content/audio';
import type { LoopId } from '../../content/audio';
import builtFiles from 'virtual:served-audio';
import type { AudioBus, AudioEngine, AudioSound } from './audio-director';
import { servedUrl } from './served-audio';

const CLICK_FREE_SECONDS = 0.01;
const ANALYSER_SIZE = 512;

interface Playing {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** Everything that touches Web Audio. Music and effects share one filter, for underwater. */
export function createWebAudioEngine(): AudioEngine {
  const context = new AudioContext();
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = OPEN_CUTOFF_HZ;
  const analyser = context.createAnalyser();
  analyser.fftSize = ANALYSER_SIZE;
  filter.connect(analyser);
  analyser.connect(context.destination);

  const buses: Record<AudioBus, GainNode> = {
    music: context.createGain(),
    sfx: context.createGain(),
  };
  buses.music.connect(filter);
  buses.sfx.connect(filter);

  let music: Playing | null = null;
  const loops = new Map<LoopId, Playing>();
  const samples = new Float32Array(ANALYSER_SIZE);

  function fadeTo(gain: GainNode, value: number, seconds: number): void {
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(value, now + seconds);
  }

  function startLooped(sound: AudioSound, bus: AudioBus): Playing {
    const source = context.createBufferSource();
    source.buffer = sound as AudioBuffer;
    source.loop = true;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(buses[bus]);
    source.start();
    return { source, gain };
  }

  function fadeAway(playing: Playing, seconds: number): void {
    fadeTo(playing.gain, 0, seconds);
    playing.source.stop(context.currentTime + seconds + CLICK_FREE_SECONDS);
  }

  // A context created during the gesture may still start suspended.
  void context.resume().catch(() => undefined);

  return {
    async load(url) {
      try {
        const response = await fetch(servedUrl(builtFiles, url));
        if (!response.ok) return null;
        return await context.decodeAudioData(await response.arrayBuffer());
      } catch {
        return null;
      }
    },
    startMusic(sound, fadeSeconds) {
      if (music) fadeAway(music, fadeSeconds);
      music = startLooped(sound, 'music');
      fadeTo(music.gain, 1, fadeSeconds);
    },
    stopMusic(fadeSeconds) {
      if (music) fadeAway(music, fadeSeconds);
      music = null;
    },
    playOnce(sound, bus, rate) {
      const source = context.createBufferSource();
      source.buffer = sound as AudioBuffer;
      source.playbackRate.value = rate;
      source.connect(buses[bus]);
      source.start();
    },
    startLoop(id, sound, gain, fadeSeconds) {
      const playing = startLooped(sound, 'sfx');
      loops.set(id, playing);
      fadeTo(playing.gain, gain, fadeSeconds);
    },
    setLoopGain(id, gain, fadeSeconds) {
      const playing = loops.get(id);
      if (playing) fadeTo(playing.gain, gain, fadeSeconds);
    },
    stopLoop(id, fadeSeconds) {
      const playing = loops.get(id);
      if (playing) fadeAway(playing, fadeSeconds);
      loops.delete(id);
    },
    setBusVolume(bus, volume) {
      buses[bus].gain.value = volume;
    },
    setLowPass(on) {
      const now = context.currentTime;
      filter.frequency.cancelScheduledValues(now);
      filter.frequency.setValueAtTime(filter.frequency.value, now);
      filter.frequency.exponentialRampToValueAtTime(
        on ? UNDERWATER_CUTOFF_HZ : OPEN_CUTOFF_HZ,
        now + CUTOFF_FADE_SECONDS,
      );
    },
    suspend() {
      void context.suspend().catch(() => undefined);
    },
    resume() {
      void context.resume().catch(() => undefined);
    },
    state: () => context.state,
    level() {
      analyser.getFloatTimeDomainData(samples);
      return samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
    },
  };
}

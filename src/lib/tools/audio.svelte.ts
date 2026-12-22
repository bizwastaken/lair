// Soundbar playback: one background track or playlist at a time (crossfaded),
// plus any number of looping ambience layers. Keeps playing while you move
// around Lair. Volumes are saved on this device.
import type { Track } from './library.svelte';
import { app } from '../store.svelte';

const fadeTime = () => app.prefs.fadeSeconds * 1000;

const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem('lair-sound') ?? '{}');
  } catch {
    return {};
  }
})();

function fade(a: HTMLAudioElement, to: number, ms: number, done?: () => void) {
  const from = a.volume;
  const start = performance.now();
  const step = (t: number) => {
    const k = ms > 0 ? Math.min(1, Math.max(0, (t - start) / ms)) : 1;
    a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) requestAnimationFrame(step);
    else done?.();
  };
  requestAnimationFrame(step);
}

interface Layer {
  key: string;
  name: string;
  url: string;
  audio: HTMLAudioElement;
}

class Sound {
  master = $state<number>(saved.master ?? 0.8);
  musicVol = $state<number>(saved.music ?? 0.7);
  ambienceVol = $state<number>(saved.ambience ?? 0.6);
  /** What the background channel is playing. */
  now = $state<null | { key: string; title: string; tracks: Track[]; index: number; paused: boolean }>(null);
  layers = $state<{ key: string; name: string; url: string }[]>([]);
  private bg: HTMLAudioElement | null = null;
  private amb = new Map<string, Layer>();

  private persist() {
    localStorage.setItem('lair-sound', JSON.stringify({ master: this.master, music: this.musicVol, ambience: this.ambienceVol }));
  }
  private get bgLevel() {
    return this.master * this.musicVol;
  }
  private get ambLevel() {
    return this.master * this.ambienceVol;
  }

  /** Play a playlist or a single track on the background channel, fading out what was there. */
  play(key: string, title: string, tracks: Track[], index = 0) {
    if (!tracks.length) return;
    if (this.now?.key === key && this.now.index === index && this.bg) {
      this.toggle();
      return;
    }
    this.now = { key, title, tracks, index, paused: false };
    this.startBg();
  }

  private startBg() {
    const n = this.now;
    if (!n) return;
    const old = this.bg;
    if (old) fade(old, 0, fadeTime(), () => old.pause());
    const a = new Audio(n.tracks[n.index].url);
    a.volume = 0;
    a.loop = n.tracks.length === 1;
    a.onended = () => this.skip(1);
    a.play().catch(() => {});
    fade(a, this.bgLevel, fadeTime());
    this.bg = a;
  }

  skip(dir: 1 | -1) {
    const n = this.now;
    if (!n) return;
    this.now = { ...n, index: (n.index + dir + n.tracks.length) % n.tracks.length, paused: false };
    this.startBg();
  }

  toggle() {
    if (!this.bg || !this.now) return;
    if (this.bg.paused) {
      this.bg.play().catch(() => {});
      this.now = { ...this.now, paused: false };
    } else {
      this.bg.pause();
      this.now = { ...this.now, paused: true };
    }
  }

  stopMusic() {
    const old = this.bg;
    if (old) fade(old, 0, fadeTime(), () => old.pause());
    this.bg = null;
    this.now = null;
  }

  /** Ambience loops layer on top of each other; calling again turns one off. */
  toggleLayer(key: string, name: string, track: Track) {
    const have = this.amb.get(key);
    if (have) {
      fade(have.audio, 0, fadeTime(), () => have.audio.pause());
      this.amb.delete(key);
    } else {
      const a = new Audio(track.url);
      a.loop = true;
      a.volume = 0;
      a.play().catch(() => {});
      fade(a, this.ambLevel, fadeTime());
      this.amb.set(key, { key, name, url: track.url, audio: a });
    }
    this.layers = [...this.amb.values()].map((l) => ({ key: l.key, name: l.name, url: l.url }));
  }

  stopAll() {
    this.stopMusic();
    for (const l of this.amb.values()) fade(l.audio, 0, fadeTime(), () => l.audio.pause());
    this.amb.clear();
    this.layers = [];
  }

  setVolume(which: 'master' | 'music' | 'ambience', v: number) {
    if (which === 'master') this.master = v;
    else if (which === 'music') this.musicVol = v;
    else this.ambienceVol = v;
    if (this.bg) this.bg.volume = this.bgLevel;
    for (const l of this.amb.values()) l.audio.volume = this.ambLevel;
    this.persist();
  }
}

export const sound = new Sound();

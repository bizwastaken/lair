// Soundbar playback, after the owner's Obsidian soundboard: one background song or
// playlist at a time (crossfaded) and any number of ambience layers. Every song goes
// through its own levelling gain, so songs from different sources play equally loud.
// Keeps playing while you move around. The two volumes are saved on this device.
import { app } from '../store.svelte';
import type { Channel, Track } from './library.svelte';
import { dbToGain, evenOut, levelGain, PROVISIONAL_DB } from './loudness';
import { leveller } from './leveller.svelte';

/** A song as the panel shows it. */
export interface Playing {
  key: string;
  title: string;
  track: Track;
  channel: Channel;
  paused: boolean;
  loop: boolean;
  volume: number;
  /** Set for playlists. */
  list?: { index: number; tracks: Track[] };
  /** Levelling applied, or undefined when this channel isn't levelled. */
  level?: { db: number; measuring: boolean };
}
export interface TrackPref { volume?: number; loop?: boolean; shuffle?: boolean }

interface Live {
  key: string;
  title: string;
  track: Track;
  channel: Channel;
  audio: HTMLAudioElement;
  state: 'playing' | 'paused' | 'stopping';
  loop: boolean;
  shuffle: boolean;
  volume: number;
  fade: number;
  tracks?: Track[];
  index: number;
  db: number;
  measuring: boolean;
  source?: MediaElementAudioSourceNode;
  norm?: GainNode;
  even?: { input: AudioNode; output: AudioNode };
  vol?: GainNode;
  meter?: AnalyserNode;
  blob?: string;
  fader?: ReturnType<typeof setInterval>;
  probe?: ReturnType<typeof setInterval>;
}
type Start = Pick<Live, 'key' | 'title' | 'channel' | 'loop' | 'shuffle' | 'volume' | 'index'> & { track: Track; tracks?: Track[] };

const clamp = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
export const shuffled = <T,>(list: T[]) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const saved = (() => {
  try { return JSON.parse(localStorage.getItem('lair-sound') ?? '{}'); }
  catch { return {}; }
})();
// Before there were only two sliders, a hidden master volume sat on top of both.
const master = typeof saved.master === 'number' ? saved.master : 1;

class Sound {
  volumes = $state<Record<Channel, number>>({ background: clamp((saved.music ?? 0.7) * master), ambience: clamp((saved.ambience ?? 0.6) * master) });
  playing = $state.raw<Playing[]>([]);
  /** What was playing before the fight, to go back to afterwards. */
  before = $state.raw<{ key: string; title: string; tracks: Track[]; index: number; at: number; single: boolean } | null>(null);
  private live = new Map<string, Live>();
  private ctx: AudioContext | null = null;
  private buses: Record<Channel, GainNode> | null = null;
  /** How files reach the mixer. Falls back when a computer's web view won't hand over their sound. */
  private route: 'direct' | 'blob' | 'plain' = 'direct';
  private heard = false;

  constructor() {
    // Changing a levelling option moves whatever is playing to its new level.
    $effect.root(() => {
      $effect(() => {
        void [app.prefs.levelMusic, app.prefs.levelAmbience, app.prefs.soundTarget, app.prefs.soundEven];
        for (const i of this.live.values()) { this.wire(i); this.level(i, true); }
        this.emit();
      });
    });
  }

  private get fadeMs() { return app.prefs.fadeSeconds * 1000; }
  levelled(channel: Channel) { return channel === 'background' ? app.prefs.levelMusic : app.prefs.levelAmbience; }
  setLevelled(channel: Channel, on: boolean) { return app.setPref(channel === 'background' ? 'levelMusic' : 'levelAmbience', on); }
  isOn(key: string) { return this.playing.find((p) => p.key === key); }

  /** Volume, loop and shuffle remembered for a song or playlist (setting `soundPrefsV1`). */
  pref(key: string): Required<TrackPref> {
    const p = (app.settings.soundPrefsV1 as Record<string, TrackPref> | undefined)?.[key];
    return { volume: p?.volume ?? 1, loop: p?.loop ?? true, shuffle: p?.shuffle ?? false };
  }
  private setPref(key: string, change: TrackPref) {
    const all = (app.settings.soundPrefsV1 as Record<string, TrackPref> | undefined) ?? {};
    void app.setSetting('soundPrefsV1', { ...all, [key]: { ...all[key], ...change } }).catch(() => {});
  }

  private emit() {
    this.playing = [...this.live.values()].filter((i) => i.state !== 'stopping').map((i) => ({
      key: i.key, title: i.title, track: i.track, channel: i.channel, paused: i.state === 'paused', loop: i.loop, volume: i.volume,
      list: i.tracks && { index: i.index, tracks: i.tracks },
      level: this.levelled(i.channel) ? { db: i.db, measuring: i.measuring } : undefined,
    }));
  }

  /** One mixer for everything: a volume per channel, then a limiter so boosted songs never clip. */
  private graph() {
    if (this.ctx || this.route === 'plain') return this.ctx;
    try {
      const ctx = new AudioContext();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -1.5;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.25;
      limiter.connect(ctx.destination);
      const bus = (channel: Channel) => {
        const g = ctx.createGain();
        g.gain.value = this.volumes[channel];
        g.connect(limiter);
        return g;
      };
      this.buses = { background: bus('background'), ambience: bus('ambience') };
      this.ctx = ctx;
    } catch { this.route = 'plain'; }
    return this.ctx;
  }

  private wire(i: Live) {
    if (!this.ctx || !i.norm || !i.vol) return;
    const want = app.prefs.soundEven && this.levelled(i.channel);
    i.norm.disconnect();
    i.even?.output.disconnect();
    i.even = want ? evenOut(this.ctx, app.prefs.soundTarget, leveller.shift(i.track.rel)) : undefined;
    if (i.even) {
      i.norm.connect(i.even.input);
      i.even.output.connect(i.vol);
    } else i.norm.connect(i.vol);
  }

  private level(i: Live, smooth: boolean) {
    i.measuring = false;
    if (!this.levelled(i.channel)) return this.setDb(i, 0, smooth);
    const known = leveller.known(i.track.rel);
    if (known !== undefined) return this.setDb(i, levelGain(known, app.prefs.soundTarget), smooth);
    i.measuring = true;
    this.setDb(i, PROVISIONAL_DB, smooth);
    void leveller.measure(i.track, true).then(() => {
      if (this.live.get(i.key) !== i) return;
      if (i.even) this.wire(i);
      this.level(i, true);
      this.emit();
    });
  }
  private setDb(i: Live, db: number, smooth: boolean) {
    i.db = db;
    if (i.norm && this.ctx) {
      const now = this.ctx.currentTime;
      i.norm.gain.cancelScheduledValues(now);
      if (smooth) i.norm.gain.setTargetAtTime(dbToGain(db), now, 0.6);
      else i.norm.gain.setValueAtTime(dbToGain(db), now);
    }
    this.apply(i);
  }
  private apply(i: Live) {
    if (i.vol) i.vol.gain.value = clamp(i.volume * i.fade);
    else i.audio.volume = clamp(i.volume * i.fade * this.volumes[i.channel] * dbToGain(i.db));
  }
  private fadeTo(i: Live, to: number, ms: number, done?: () => void) {
    clearInterval(i.fader);
    const from = i.fade, start = performance.now();
    const step = () => {
      const t = ms > 0 ? Math.min(1, (performance.now() - start) / ms) : 1;
      i.fade = from + (to - from) * t;
      this.apply(i);
      if (t < 1) return;
      clearInterval(i.fader);
      done?.();
    };
    if (ms > 0) i.fader = setInterval(step, 30);
    else step();
  }

  private kill(i: Live) {
    clearInterval(i.fader);
    clearInterval(i.probe);
    i.source?.disconnect();
    i.norm?.disconnect();
    i.even?.output.disconnect();
    i.vol?.disconnect();
    i.audio.pause();
    i.audio.removeAttribute('src');
    i.audio.load();
    if (i.blob) URL.revokeObjectURL(i.blob);
    if (this.live.get(i.key) === i) this.live.delete(i.key);
  }

  private async start(s: Start, fadeMs = this.fadeMs, at = 0, route = this.route) {
    const old = this.live.get(s.key);
    if (old) {
      // Let the last song fade out under the next one.
      this.live.delete(s.key);
      old.state = 'stopping';
      this.fadeTo(old, 0, old.audio.paused ? 0 : fadeMs, () => this.kill(old));
    }
    const audio = new Audio();
    const ctx = route === 'plain' ? null : this.graph();
    const i: Live = { ...s, audio, state: 'playing', fade: 0, db: 0, measuring: false };
    if (ctx) audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.loop = i.loop && !i.tracks;
    if (ctx && this.buses) {
      i.source = ctx.createMediaElementSource(audio);
      i.norm = ctx.createGain();
      i.vol = ctx.createGain();
      i.source.connect(i.norm);
      i.vol.connect(this.buses[i.channel]);
      i.meter = ctx.createAnalyser();
      i.meter.fftSize = 512;
      i.vol.connect(i.meter);
      this.wire(i);
      if (ctx.state === 'suspended') void ctx.resume();
    }
    this.live.set(i.key, i);
    this.level(i, false);
    this.emit();
    if (i.tracks && i.tracks.length > 1 && this.levelled(i.channel)) void leveller.measure(i.tracks[(i.index + 1) % i.tracks.length]);

    const current = () => this.live.get(i.key) === i;
    const failed = () => {
      if (!current()) return;
      if (route !== 'plain') return void this.start({ ...s, volume: i.volume, loop: i.loop }, fadeMs, at, 'plain');
      this.kill(i);
      this.emit();
      app.notify(`Could not play “${i.track.name}”. The file may be missing or damaged.`, 'error');
    };
    audio.addEventListener('ended', () => {
      if (!current() || i.state === 'stopping') return;
      if (i.tracks) this.advance(i, 1, true);
      else { this.kill(i); this.emit(); }
    });
    audio.addEventListener('error', () => { if (audio.hasAttribute('src')) failed(); });
    try {
      let url = i.track.url;
      if (route === 'blob') {
        const res = await fetch(url);
        if (!res.ok) throw Error('HTTP ' + res.status);
        const blob = URL.createObjectURL(await res.blob());
        if (!current()) return URL.revokeObjectURL(blob);
        url = i.blob = blob;
      }
      audio.src = url;
      if (at) audio.currentTime = at;
      if (i.state === 'playing') {
        await audio.play();
        if (current() && i.state === 'playing') this.fadeTo(i, 1, fadeMs);
      }
      if (ctx && !this.heard) this.listen(i, s, route);
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') failed();
    }
  }

  /** Some web views play a file into the mixer as pure silence instead of failing. Notice, and take another route. */
  private listen(i: Live, s: Start, route: 'direct' | 'blob' | 'plain') {
    if (!this.ctx || !i.source) return;
    const probe = this.ctx.createAnalyser();
    i.source.connect(probe);
    const buf = new Float32Array(probe.fftSize);
    i.probe = setInterval(() => {
      if (this.live.get(i.key) !== i) return clearInterval(i.probe);
      if (i.audio.paused || this.ctx?.state !== 'running') return;
      probe.getFloatTimeDomainData(buf);
      if (buf.some((v) => v !== 0)) this.heard = true;
      if (this.heard) {
        clearInterval(i.probe);
        i.source?.disconnect(probe);
      } else if (i.audio.currentTime > 4) {
        clearInterval(i.probe);
        const next = route === 'direct' ? 'blob' : 'plain';
        this.route = next;
        void this.start({ ...s, volume: i.volume, loop: i.loop }, 300, i.audio.currentTime, next);
      }
    }, 250);
  }

  private clearChannel(channel: Channel, except: string) {
    if (channel === 'background' && app.prefs.oneBackground)
      for (const i of [...this.live.values()]) if (i.channel === channel && i.key !== except) this.stop(i.key);
  }

  /** Play one song, or stop it if it is already on. */
  toggleTrack(track: Track, channel: Channel) {
    const key = track.rel;
    if (this.isOn(key)) return this.stop(key);
    this.clearChannel(channel, key);
    const { volume, loop } = this.pref(key);
    void this.start({ key, title: track.name, track, channel, loop, shuffle: false, volume, index: 0 });
  }
  /** Play a playlist, or stop it if it is already on. */
  toggleList(key: string, title: string, tracks: Track[], channel: Channel, shuffle = this.pref(key).shuffle) {
    if (this.isOn(key)) return this.stop(key);
    if (!tracks.length) return;
    this.clearChannel(channel, key);
    const list = shuffle ? shuffled(tracks) : [...tracks];
    const { volume, loop } = this.pref(key);
    void this.start({ key, title, track: list[0], tracks: list, channel, loop, shuffle, volume, index: 0 });
  }

  private advance(i: Live, dir: 1 | -1, natural = false) {
    let tracks = i.tracks!, index = i.index + dir;
    if (index >= tracks.length) {
      if (natural && !i.loop) { this.kill(i); this.emit(); return; }
      index = 0;
      if (i.shuffle) tracks = shuffled(tracks);
    }
    if (index < 0) index = tracks.length - 1;
    void this.start({ key: i.key, title: i.title, channel: i.channel, loop: i.loop, shuffle: i.shuffle, volume: i.volume, tracks, index, track: tracks[index] }, natural ? 0 : Math.min(this.fadeMs, 400));
  }
  skip(key: string, dir: 1 | -1) {
    const i = this.live.get(key);
    if (!i?.tracks) return;
    if (dir < 0 && i.audio.currentTime > 3) i.audio.currentTime = 0;
    else this.advance(i, dir);
  }

  stop(key: string) {
    const i = this.live.get(key);
    if (!i || i.state === 'stopping') return;
    i.state = 'stopping';
    this.emit();
    this.fadeTo(i, 0, i.audio.paused ? 0 : this.fadeMs, () => this.kill(i));
  }
  stopAll() { for (const key of [...this.live.keys()]) this.stop(key); }

  togglePause(key: string) {
    const i = this.live.get(key);
    if (!i) return;
    if (i.state === 'playing') {
      i.state = 'paused';
      this.fadeTo(i, 0, Math.min(this.fadeMs, 400), () => i.audio.pause());
    } else if (i.state === 'paused') {
      i.state = 'playing';
      if (this.ctx?.state === 'suspended') void this.ctx.resume();
      void i.audio.play().then(() => this.fadeTo(i, 1, Math.min(this.fadeMs, 400))).catch(() => {});
    }
    this.emit();
  }

  setVolume(channel: Channel, v: number) {
    this.volumes[channel] = clamp(v);
    if (this.buses && this.ctx) this.buses[channel].gain.setTargetAtTime(this.volumes[channel], this.ctx.currentTime, 0.03);
    for (const i of this.live.values()) this.apply(i);
    localStorage.setItem('lair-sound', JSON.stringify({ music: this.volumes.background, ambience: this.volumes.ambience }));
  }
  /** `keep` is false while a slider is still moving. */
  setTrackVolume(key: string, v: number, keep = true) {
    const i = this.live.get(key);
    if (!i) return;
    i.volume = clamp(v);
    this.apply(i);
    if (keep) { this.setPref(key, { volume: i.volume }); this.emit(); }
  }
  setLoop(key: string, loop: boolean) {
    const i = this.live.get(key);
    if (!i) return;
    i.loop = loop;
    i.audio.loop = loop && !i.tracks;
    this.setPref(key, { loop });
    this.emit();
  }

  position(key: string) {
    const a = this.live.get(key)?.audio;
    return { time: a?.currentTime ?? 0, length: a && Number.isFinite(a.duration) ? a.duration : 0 };
  }
  /** Remember this song and its place in it. */
  keepPlace(p: Playing | undefined) {
    this.before = p ? { key: p.key, title: p.title, tracks: p.list?.tracks ?? [p.track], index: p.list?.index ?? 0, at: this.position(p.key).time, single: !p.list } : null;
  }
  /** Pick up where keepPlace left off. */
  resumePlace() {
    const b = this.before;
    this.before = null;
    if (!b) return false;
    this.clearChannel('background', b.key);
    const { volume, loop, shuffle } = this.pref(b.key);
    void this.start({ key: b.key, title: b.title, track: b.tracks[b.index], tracks: b.single ? undefined : b.tracks, index: b.index, channel: 'background', loop, shuffle, volume }, this.fadeMs, b.at);
    return true;
  }
  /** How hard a track is playing right now, 0 to 1, for the strings in the panel. */
  swing(key: string) {
    const i = this.live.get(key);
    if (!i || i.state !== 'playing') return 0;
    if (!i.meter) return 0.4 * i.volume;
    const buf = new Float32Array(i.meter.fftSize);
    i.meter.getFloatTimeDomainData(buf);
    return Math.min(1, Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length) * 6);
  }
  seek(key: string, seconds: number) {
    const a = this.live.get(key)?.audio;
    if (a && Number.isFinite(seconds)) a.currentTime = Math.max(0, seconds);
  }
}

export const sound = new Sound();

// Song lengths for the list, read a few at a time so a USB drive keeps up.
const lengths = new Map<string, Promise<number>>();
let reading = 0;
const waiting: (() => void)[] = [];
export function songLength(track: Track): Promise<number> {
  let p = lengths.get(track.rel);
  if (!p) {
    p = (async () => {
      if (reading >= 4) await new Promise<void>((go) => waiting.push(go));
      reading++;
      const a = new Audio();
      const length = await new Promise<number>((done) => {
        a.preload = 'metadata';
        a.onloadedmetadata = () => done(Number.isFinite(a.duration) ? a.duration : 0);
        a.onerror = () => done(0);
        a.src = track.url;
      });
      a.onerror = null;
      a.removeAttribute('src');
      reading--;
      waiting.shift()?.();
      return length;
    })();
    lengths.set(track.rel, p);
  }
  return p;
}

// Soundbar playback, after the owner's Obsidian soundboard: one background song or
// playlist at a time (crossfaded) and any number of ambience layers. Every song goes
// through its own levelling gain, so songs from different sources play equally loud.
// Keeps playing while you move around. The two volumes are saved on this device.
import { app } from '../store.svelte';
import type { Channel, Track } from './moods';
import { dbToGain, levelGain, PROVISIONAL_DB, TARGET_LUFS } from './loudness';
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
export interface TrackPref { volume?: number; loop?: boolean }

interface Live {
  key: string;
  title: string;
  track: Track;
  channel: Channel;
  audio: HTMLAudioElement;
  state: 'playing' | 'paused' | 'stopping';
  loop: boolean;
  volume: number;
  fade: number;
  tracks?: Track[];
  index: number;
  db: number;
  measuring: boolean;
  source?: MediaElementAudioSourceNode;
  norm?: GainNode;
  vol?: GainNode;
  meter?: AnalyserNode;
  blob?: string;
  loading?: AbortController;
  loadWholeFile?: boolean;
  file?: Blob;
  levelPending?: boolean;
  fader?: ReturnType<typeof setInterval>;
  probe?: ReturnType<typeof setInterval>;
}
type Start = Pick<Live, 'key' | 'title' | 'channel' | 'loop' | 'volume' | 'index'> & { track: Track; tracks?: Track[] };

type Route = 'direct' | 'blob' | 'plain' | 'plain-blob';
const isMac = /Mac/.test(navigator.platform);
const clamp = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const saved = (() => {
  try { return JSON.parse(localStorage.getItem('lair-sound') ?? '{}'); }
  catch { return {}; }
})();
// Before there were only two sliders, a hidden master volume sat on top of both.
const master = typeof saved.master === 'number' ? saved.master : 1;

class Sound {
  volumes = $state<Record<Channel, number>>({ background: clamp((saved.music ?? 0.7) * master), ambience: clamp((saved.ambience ?? 0.6) * master) });
  playing = $state.raw<Playing[]>([]);
  private live = new Map<string, Live>();
  private ctx: AudioContext | null = null;
  private buses: Record<Channel, GainNode> | null = null;
  /** How files reach the mixer. Falls back when a computer's web view won't hand over their sound. */
  private route: Route = 'direct';
  private heard = false;

  constructor() {
    // Changing a levelling option moves whatever is playing to its new level.
    $effect.root(() => {
      $effect(() => {
        void [app.prefs.levelMusic, app.prefs.levelAmbience];
        for (const i of this.live.values()) this.level(i, true);
        this.emit();
      });
    });
  }

  private get fadeMs() { return app.prefs.fadeSeconds * 1000; }
  levelled(channel: Channel) { return channel === 'background' ? app.prefs.levelMusic : app.prefs.levelAmbience; }
  setLevelled(channel: Channel, on: boolean) { return app.setPref(channel === 'background' ? 'levelMusic' : 'levelAmbience', on); }
  isOn(key: string) { return this.playing.find((p) => p.key === key); }

  /** Volume and loop remembered for a song or playlist (setting `soundPrefsV1`). */
  pref(key: string): Required<TrackPref> {
    const p = (app.settings.soundPrefsV1 as Record<string, TrackPref> | undefined)?.[key];
    return { volume: p?.volume ?? 1, loop: p?.loop ?? true };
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
    i.norm.disconnect();
    i.norm.connect(i.vol);
  }

  private level(i: Live, smooth: boolean) {
    i.measuring = false;
    if (!this.levelled(i.channel)) return this.setDb(i, 0, smooth);
    const known = leveller.known(i.track.rel);
    if (known !== undefined) return this.setDb(i, levelGain(known, TARGET_LUFS), smooth);
    i.measuring = true;
    this.setDb(i, PROVISIONAL_DB, smooth);
    if (i.levelPending || (i.loadWholeFile && !i.file)) return;
    i.levelPending = true;
    void leveller.measure(i.track, true, i.file).then(() => {
      i.levelPending = false;
      if (this.live.get(i.key) !== i) return;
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
    i.vol?.disconnect();
    i.loading?.abort();
    i.audio.pause();
    i.audio.removeAttribute('src');
    i.audio.load();
    if (i.blob) URL.revokeObjectURL(i.blob);
    if (this.live.get(i.key) === i) this.live.delete(i.key);
  }

  private async start(s: Start, fadeMs = this.fadeMs, at = 0, route: Route = this.route) {
    const old = this.live.get(s.key);
    if (old) {
      // Let the last song fade out under the next one.
      this.live.delete(s.key);
      old.state = 'stopping';
      this.fadeTo(old, 0, old.audio.paused ? 0 : fadeMs, () => this.kill(old));
    }
    const audio = new Audio();
    // WKWebView can stop fetching byte ranges from a custom scheme. A blob gives
    // its media player the complete local file, while other platforms stream it.
    const localMacTrack = isMac && s.track.url.startsWith('asset:');
    if (localMacTrack) route = route === 'plain' || route === 'plain-blob' ? 'plain-blob' : 'blob';
    const ctx = route === 'plain' || route === 'plain-blob' ? null : this.graph();
    const i: Live = { ...s, audio, state: 'playing', fade: 0, db: 0, measuring: false, loadWholeFile: route === 'blob' || route === 'plain-blob' };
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
      if (ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {});
    }
    this.live.set(i.key, i);
    this.level(i, false);
    this.emit();
    if (!localMacTrack && i.tracks && i.tracks.length > 1 && this.levelled(i.channel)) void leveller.measure(i.tracks[(i.index + 1) % i.tracks.length]);

    const current = () => this.live.get(i.key) === i && i.state !== 'stopping';
    let fetched = false;
    const failed = () => {
      if (!current()) return;
      if (ctx) {
        const next = fetched ? 'plain-blob' : 'plain';
        if (!localMacTrack || route !== 'blob' || fetched) {
          void this.start({ ...s, volume: i.volume, loop: i.loop }, fadeMs, i.audio.currentTime || at, next);
          return;
        }
      }
      this.kill(i);
      this.emit();
      const unsupported = fetched && /\.ogg$/i.test(i.track.rel) && !audio.canPlayType('audio/ogg; codecs="vorbis"');
      app.notify(unsupported
        ? `This version of macOS could not play “${i.track.name}”. Try an MP3 or WAV file.`
        : `Could not play “${i.track.name}”. Check that the drive is connected and the file opens.`, 'error');
    };
    audio.addEventListener('ended', () => {
      if (!current()) return;
      if (i.tracks) this.advance(i, 1, true);
      else { this.kill(i); this.emit(); }
    });
    audio.addEventListener('error', () => { if (audio.hasAttribute('src')) failed(); });
    try {
      let url = i.track.url;
      if (i.loadWholeFile) {
        i.loading = new AbortController();
        const res = await fetch(url, { signal: i.loading.signal });
        if (!res.ok || res.status === 206) throw Error('HTTP ' + res.status);
        const file = await res.blob();
        i.loading = undefined;
        if (!current()) return;
        // Keep the codec type when the local protocol reports a generic MIME type.
        const mime = /\.(?:ogg|oga)$/i.test(i.track.rel) ? 'audio/ogg' : file.type;
        url = i.blob = URL.createObjectURL(mime === file.type ? file : file.slice(0, file.size, mime));
        i.file = file;
        fetched = true;
      }
      if (at > 0) audio.addEventListener('loadedmetadata', () => {
        if (current() && (!Number.isFinite(audio.duration) || at < audio.duration)) audio.currentTime = at;
      }, { once: true });
      audio.src = url;
      if (i.state === 'playing') {
        await audio.play();
        if (current() && i.state === 'playing') this.fadeTo(i, 1, fadeMs);
      }
      if (fetched && current()) { this.level(i, true); this.emit(); }
      if (ctx && !this.heard) this.listen(i, s, route);
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') failed();
    }
  }

  /** Some web views play a file into the mixer as pure silence instead of failing. Notice, and take another route. */
  private listen(i: Live, s: Start, route: Route) {
    if (!this.ctx || !i.source) return;
    const probe = this.ctx.createAnalyser();
    i.source.connect(probe);
    const buf = new Float32Array(probe.fftSize);
    i.probe = setInterval(() => {
      if (this.live.get(i.key) !== i || i.state === 'stopping') return clearInterval(i.probe);
      if (i.state !== 'playing') return;
      if (i.audio.paused || this.ctx?.state !== 'running') return;
      probe.getFloatTimeDomainData(buf);
      if (buf.some((v) => v !== 0)) this.heard = true;
      if (this.heard) {
        clearInterval(i.probe);
        i.source?.disconnect(probe);
      } else if (i.audio.currentTime > 4) {
        clearInterval(i.probe);
        const next = route === 'direct' ? 'blob' : 'plain-blob';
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
    void this.start({ key, title: track.name, track, channel, loop, volume, index: 0 });
  }
  /** Play a playlist in its own order, or stop it if it is already on. */
  toggleList(key: string, title: string, tracks: Track[], channel: Channel) {
    if (this.isOn(key)) return this.stop(key);
    if (!tracks.length) return;
    this.clearChannel(channel, key);
    const { volume, loop } = this.pref(key);
    void this.start({ key, title, track: tracks[0], tracks: [...tracks], channel, loop, volume, index: 0 });
  }

  private advance(i: Live, dir: 1 | -1, natural = false) {
    const tracks = i.tracks!;
    let index = i.index + dir;
    if (index >= tracks.length) {
      if (natural && !i.loop) { this.kill(i); this.emit(); return; }
      index = 0;
    }
    if (index < 0) index = tracks.length - 1;
    void this.start({ key: i.key, title: i.title, channel: i.channel, loop: i.loop, volume: i.volume, tracks, index, track: tracks[index] }, natural ? 0 : Math.min(this.fadeMs, 400));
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
    i.loading?.abort();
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
      if (i.loading) { this.emit(); return; }
      if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') void this.ctx.resume().catch(() => {});
      void i.audio.play().then(() => {
        if (this.live.get(key) === i && i.state === 'playing') this.fadeTo(i, 1, Math.min(this.fadeMs, 400));
      }).catch(() => {
        if (this.live.get(key) !== i || i.state !== 'playing') return;
        i.state = 'paused';
        this.emit();
        app.notify('Could not resume this track.', 'error');
      });
    }
    this.emit();
  }

  setVolume(channel: Channel, v: number) {
    this.volumes[channel] = clamp(v);
    if (this.buses && this.ctx) this.buses[channel].gain.setTargetAtTime(this.volumes[channel], this.ctx.currentTime, 0.03);
    for (const i of this.live.values()) this.apply(i);
    localStorage.setItem('lair-sound', JSON.stringify({ music: this.volumes.background, ambience: this.volumes.ambience }));
  }
  /** Also remembered for a track that isn't playing. `keep` is false while a slider is still moving. */
  setTrackVolume(key: string, v: number, keep = true) {
    const i = this.live.get(key), volume = clamp(v);
    if (i) { i.volume = volume; this.apply(i); }
    if (keep) { this.setPref(key, { volume }); this.emit(); }
  }
  setLoop(key: string, loop: boolean) {
    const i = this.live.get(key);
    if (i) { i.loop = loop; i.audio.loop = loop && !i.tracks; }
    this.setPref(key, { loop });
    this.emit();
  }

  position(key: string) {
    const a = this.live.get(key)?.audio;
    return { time: a?.currentTime ?? 0, length: a && Number.isFinite(a.duration) ? a.duration : 0 };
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
  let p = lengths.get(track.url);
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
    lengths.set(track.url, p);
  }
  return p;
}

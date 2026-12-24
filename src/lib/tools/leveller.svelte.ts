// Measures how loud each song is, one at a time, and remembers it in the campaign
// (setting `soundLoudness`), so the USB carries the measurements between computers.
import { app } from '../store.svelte';
import { beforeClosing } from '../unsaved';
import type { Track } from './moods';
import { dbToGain, evenOut, gatedLoudness, levelGain } from './loudness';

const RATE = 16000;
const MB = 1024 * 1024;

/** Loudness in LUFS, and how far evening out moves it. How far depends on the song, so it is measured too. */
type Measured = [lufs: number, shift: number];
const REFERENCE = -18;

async function analyse(track: Track): Promise<Measured | null> {
  const res = await fetch(track.url);
  if (!res.ok) throw Error('HTTP ' + res.status);
  const bytes = await res.arrayBuffer();
  const decode = (b: ArrayBuffer) => new OfflineAudioContext(1, 1, RATE).decodeAudioData(b);
  // Hour-long mixes would fill the memory once decoded: their first minutes are enough.
  const limit = /\.wav$/i.test(track.rel) ? 60 * MB : 8 * MB;
  let audio: AudioBuffer;
  if (bytes.byteLength <= limit) audio = await decode(bytes);
  else
    try { audio = await decode(bytes.slice(0, limit)); }
    catch (e) { if (bytes.byteLength > 40 * MB) throw e; audio = await decode(bytes); }
  const lufs = await loudness(audio);
  if (lufs === null) return null;
  const evened = await loudness(audio, levelGain(lufs, REFERENCE));
  const round = (v: number) => Math.round(v * 10) / 10;
  return [round(lufs), evened === null ? 0 : round(evened - REFERENCE)];
}

async function loudness(audio: AudioBuffer, evenAt?: number): Promise<number | null> {
  const n = Math.min(2, audio.numberOfChannels);
  const ctx = new OfflineAudioContext(n, audio.length, RATE);
  const src = ctx.createBufferSource();
  src.buffer = audio;
  const shelf = ctx.createBiquadFilter();
  shelf.type = 'highshelf';
  shelf.frequency.value = 1500;
  shelf.gain.value = 4;
  const lowCut = ctx.createBiquadFilter();
  lowCut.type = 'highpass';
  lowCut.frequency.value = 38;
  lowCut.Q.value = 0.5;
  if (evenAt === undefined) src.connect(shelf);
  else {
    const gain = ctx.createGain(), even = evenOut(ctx, REFERENCE);
    gain.gain.value = dbToGain(evenAt);
    src.connect(gain).connect(even.input);
    even.output.connect(shelf);
  }
  shelf.connect(lowCut).connect(ctx.destination);
  src.start();
  const out = await ctx.startRendering();
  return gatedLoudness(Array.from({ length: n }, (_, i) => out.getChannelData(i)), RATE);
}

type Saved = Record<string, Measured>;

class Leveller {
  /** Measured since the last save. */
  private fresh = $state.raw<Saved>({});
  /** Couldn't be read. Kept for this visit only, as another computer may manage it. */
  failed = $state.raw<Set<string>>(new Set());
  /** Songs left in a "measure everything" run. */
  left = $state(0);
  private queue: { track: Track; bulk: boolean; done: ((v: number | null) => void)[] }[] = [];
  private busy = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  private get saved() { return (app.settings.soundLoudness as Saved | undefined) ?? {}; }

  /** LUFS, null when it can't be measured, undefined when not measured yet. */
  known(rel: string): number | null | undefined {
    return this.song(rel)?.[0] ?? (this.failed.has(rel) ? null : undefined);
  }
  /** How much louder evening out makes this song. */
  shift(rel: string) { return this.song(rel)?.[1] ?? 0; }
  private song(rel: string): Measured | undefined { return this.fresh[rel] ?? this.saved[rel]; }

  measure(track: Track, urgent = false): Promise<number | null> {
    const known = this.known(track.rel);
    if (known !== undefined) return Promise.resolve(known);
    return new Promise((done) => {
      const at = this.queue.findIndex((j) => j.track.rel === track.rel);
      const job = at < 0 ? { track, bulk: false, done: [] } : this.queue.splice(at, 1)[0];
      job.done.push(done);
      if (urgent) this.queue.unshift(job);
      else {
        // Ahead of a bulk run, which can take half an hour.
        const bulk = this.queue.findIndex((j) => j.bulk);
        this.queue.splice(bulk < 0 ? this.queue.length : bulk, 0, job);
      }
      void this.run();
    });
  }

  measureAll(tracks: Track[]) {
    const waiting = new Set(this.queue.map((j) => j.track.rel));
    for (const track of tracks)
      if (this.known(track.rel) === undefined && !waiting.has(track.rel)) this.queue.push({ track, bulk: true, done: [] });
    this.count();
    void this.run();
  }

  /** Keep what was measured since the last save. */
  keep() {
    if (this.timer) { clearTimeout(this.timer); return this.save(); }
  }

  stop() {
    this.queue = this.queue.filter((j) => !j.bulk);
    this.count();
    void this.keep();
  }

  async forget() {
    this.stop();
    this.fresh = {};
    this.failed = new Set();
    await app.setSetting('soundLoudness', {});
  }

  private count() { this.left = this.queue.filter((j) => j.bulk).length; }

  private async run() {
    if (this.busy) return;
    this.busy = true;
    while (this.queue.length) {
      const job = this.queue.shift()!;
      const { rel } = job.track;
      if (this.known(rel) === undefined) {
        const measured = await analyse(job.track).catch(() => null);
        if (!measured) this.failed = new Set(this.failed).add(rel);
        else {
          this.fresh = { ...this.fresh, [rel]: measured };
          this.timer ??= setTimeout(() => void this.save(), this.left ? 20000 : 3000);
        }
      }
      for (const done of job.done) done(this.known(rel) ?? null);
      this.count();
      await new Promise((r) => setTimeout(r, 60));
    }
    this.busy = false;
  }

  private async save() {
    this.timer = undefined;
    if (!app.worldPath) return;
    const batch = this.fresh;
    try {
      await app.setSetting('soundLoudness', { ...this.saved, ...batch });
      this.fresh = Object.fromEntries(Object.entries(this.fresh).filter(([rel]) => !(rel in batch)));
    } catch { /* The next song measured tries again. */ }
  }
}

export const leveller = new Leveller();
beforeClosing(() => leveller.keep());

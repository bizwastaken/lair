// What the Soundbar shows and plays next: the chosen mood on each side, favourites, and
// stepping through a mood. Shared by the panel and the one-line widget on the Dashboard.
// It only ever starts a song when a button is pressed.
import { api } from '../api';
import { app } from '../store.svelte';
import { sound, type Playing } from './audio.svelte';
import { library } from './library.svelte';
import { folderFor, natural, neighbour, readMoods, same, songsOf, type Channel, type Mood, type MusicGroup, type Side, type Sorting, type Track } from './moods';

/** Every song on that side, instead of one mood. */
export const ALL = '*';
interface Panel { active?:Channel; tiles?:boolean; background: string; ambience: string; side: 'calm' | 'combat'; favourites: string[] }
const start: Panel = { background: ALL, ambience: ALL, side: 'calm', favourites: [] };
const folders = (m: Mood | undefined, side: Side) => m?.[side] ?? [];
const failed = () => app.notify('Could not save that change.', 'error');

class Soundbar {
  private saved = $derived({ ...start, ...(app.settings.soundPanelV1 as Partial<Panel> | undefined) });
  moods = $derived(readMoods(library.music));
  /** The moods to choose from. Hidden folders are left out. */
  shown = $derived(readMoods(library.music.filter((g) => !g.hidden)));
  private homes = $derived(new Map(library.music.flatMap((g) => songsOf(g).map((t) => [t.rel, g] as const))));
  /** The folder a song is in. */
  home(track: Track) { return this.homes.get(track.rel); }
  mood(name: string) { return this.moods.find((m) => same(m.name, name)); }

  /** The mood chosen for a channel. Falls back to everything if it was renamed or its folder is gone. */
  chosen(channel: Channel) {
    const m = this.shown.find(m => same(m.name, this.saved[channel]));
    return m && (channel === 'ambience' ? m.ambience.length : m.calm.length + m.combat.length) ? m.name : ALL;
  }
  /** Calm or combat, when the chosen mood has both; otherwise the one it has. */
  side = $derived.by((): 'calm' | 'combat' => {
    const m = this.shown.find(m => same(m.name, this.chosen('background')));
    return !m || (m.calm.length && m.combat.length) ? this.saved.side : m.combat.length ? 'combat' : 'calm';
  });
  private save(change: Partial<Panel>) { void app.setSetting('soundPanelV1', { ...this.saved, ...change }).catch(failed); }
  choose(channel: Channel, name: string, side: 'calm' | 'combat' = 'calm') { this.save({ active: channel, [channel]: name, ...(channel === 'background' ? { side } : {}) }); }

  active = $derived.by((): Channel => {
    const channel = this.saved.active === 'ambience' ? 'ambience' : 'background';
    if (this.saved.active || library.music.some(g => g.channel === channel && !g.hidden)) return channel;
    return library.music.some(g => g.channel === 'ambience' && !g.hidden) ? 'ambience' : channel;
  });
  tiles = $derived(this.saved.tiles === true);
  browse(active: Channel) { this.save({ active }); }
  setTiles(tiles: boolean) { this.save({ tiles }); }

  /** Folders behind the chosen mood. */
  groups(channel: Channel): MusicGroup[] {
    const name = this.chosen(channel);
    if (name === ALL) return library.music.filter((g) => g.channel === channel && !g.hidden);
    return folders(this.shown.find(m => same(m.name, name)), channel === 'ambience' ? 'ambience' : this.side);
  }

  favourites = $derived(this.saved.favourites.map((f) => this.shown.find((m) => same(m.name, f))).filter((m) => !!m && m.calm.length + m.combat.length > 0) as Mood[]);
  isFavourite(name: string) { return this.saved.favourites.some((f) => same(f, name)); }
  setFavourite(name: string, on: boolean) {
    this.save({ favourites: [...this.saved.favourites.filter((f) => !same(f, name)), ...(on ? [name] : [])].sort(natural) });
  }

  playing(channel: Channel) { return sound.playing.filter((p) => p.channel === channel); }
  /** The big button: pause or resume what is on, or play the first song in the chosen mood. */
  toggle(channel: Channel) {
    const on = this.playing(channel);
    if (!on.length) {
      const first = this.groups(channel).flatMap(songsOf)[0];
      return first ? sound.toggleTrack(first, channel) : undefined;
    }
    const pause = on.some((p) => !p.paused);
    for (const p of on) if (p.paused !== pause) sound.togglePause(p.key);
  }
  stop(channel: Channel) { for (const p of this.playing(channel)) sound.stop(p.key); }
  /** Back or next: through a playlist in its own order, or through the song's mood. */
  step(p: Playing, by: 1 | -1) {
    if (p.list) return sound.skip(p.key, by);
    if (by < 0 && sound.position(p.key).time > 3) return sound.seek(p.key, 0);
    const g = this.home(p.track);
    const next = g && neighbour(folders(this.mood(g.name), g.side).flatMap(songsOf), p.track.rel, by);
    if (!next || next.rel === p.track.rel) return sound.seek(p.key, 0);
    sound.stop(p.key);
    if (!sound.isOn(next.rel)) sound.toggleTrack(next, p.channel);
  }

  /** Remember what the user says about some folders. */
  sort(groups: MusicGroup[], change: Sorting) {
    const all = { ...(app.settings.soundFoldersV1 as Record<string, Sorting> | undefined) };
    for (const g of groups) all[g.key] = { ...all[g.key], ...change };
    return app.setSetting('soundFoldersV1', all).catch(failed);
  }
  async rename(g: MusicGroup, name: string) {
    name = name.trim();
    if (!name || name === ALL || name === g.name) return;
    const old = g.name, last = library.music.filter((x) => same(x.name, old)).length === 1;
    await this.sort([g], { name });
    // The dropdowns and favourites follow a mood to its new name.
    if (!last) return;
    const move = (x: string) => (same(x, old) ? name : x);
    this.save({ background: move(this.saved.background), ambience: move(this.saved.ambience), favourites: [...new Set(this.saved.favourites.map(move))] });
  }
  /** Hiding a mood hides every folder it is made of on that channel. */
  hide(g: MusicGroup) { return this.sort(library.music.filter((x) => same(x.name, g.name) && x.channel === g.channel), { hidden: !g.hidden }); }
  /** The user has seen the guesses and moved on. */
  settle() {
    const unsure = library.music.filter((g) => g.unsure);
    if (unsure.length) void this.sort(unsure, { side: 'ambience' });
  }

  /** Ask for a folder of songs. `instead` replaces the folders chosen before. True if songs were found. */
  async chooseFolder(instead = false): Promise<boolean> {
    if (api.backend === 'browser') { app.notify('Choosing a folder needs the desktop app.', 'error'); return false; }
    const path = await api.pickFolder('Choose a folder of songs');
    if (!path) return false;
    const before = app.device.music ?? [];
    if (!instead && before.includes(path)) { app.notify('That folder is already here.'); return false; }
    const old = new Set(instead ? [] : library.files.filter((f) => f.from === 'music').map((f) => f.path));
    try {
      app.device = await api.setMusicFolders(instead ? [path] : [...before, path]);
      await library.load(true);
      if (library.files.some((f) => f.from === 'music' && !old.has(f.path))) return true;
      app.device = await api.setMusicFolders(before);
      await library.load(true);
      app.notify('There are no songs in that folder.', 'error');
    } catch { failed(); }
    return false;
  }
  async removeFolder(path: string) {
    try {
      app.device = await api.setMusicFolders((app.device.music ?? []).filter((p) => p !== path));
      await library.load(true);
    } catch { failed(); }
  }

  /** Copy songs into the world, under a mood. Returns how many made it. */
  async add(files: File[], mood: string, side: Side) {
    let done = 0;
    for (const f of files) {
      try { await api.addSong(folderFor(mood, side), f); done++; }
      catch (e) { app.notify(`Could not add “${f.name}”. ${e instanceof Error ? e.message : typeof e === 'string' ? e : ''}`.trim(), 'error'); }
    }
    await library.load(true);
    return done;
  }
  isAdded(track: Track) { return this.home(track)?.key.startsWith('added/') ?? false; }
  async removeSong(track: Track) {
    if (sound.isOn(track.rel)) sound.stop(track.rel);
    try { await api.removeSong(track.rel); await library.load(true); }
    catch { app.notify('Could not remove that song. Stop it first, then try again.', 'error'); }
  }
}

export const soundbar = new Soundbar();
export const AUDIO = /\.(mp3|ogg|wav|flac|m4a|opus|webm)$/i;

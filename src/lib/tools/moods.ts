// Turns folders of songs into moods for the Soundbar. A folder is calm, combat or
// ambience: its name decides to begin with, and the user can change that, rename it or
// hide it (setting `soundFoldersV1`). Folders that share a name are one mood.
import type { LibraryFile } from '../api';

export type Channel = 'background' | 'ambience';
export type Side = 'calm' | 'combat' | 'ambience';
export interface Track {
  name: string;
  url: string;
  /** Path inside its folder, the same on every computer. */
  rel: string;
}
/** What the user changed about a folder. */
export interface Sorting { name?: string; side?: Side; hidden?: boolean }
export interface MusicGroup {
  /** The folder. Never changes with the mood's name or side. */
  key: string;
  /** The mood it belongs to. */
  name: string;
  side: Side;
  channel: Channel;
  hidden: boolean;
  /** The side is a guess worth checking. */
  unsure: boolean;
  tracks: Track[];
  /** Folders inside this one. */
  playlists: { key: string; name: string; tracks: Track[] }[];
}
export interface Mood { name: string; calm: MusicGroup[]; combat: MusicGroup[]; ambience: MusicGroup[] }

export const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
export const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const stem = (p: string) => p.slice(p.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '');

const ENDING = /^(.+?)\s+-\s+(backgrounds?|calm|combat|ambien(?:ce|t))$/i;
const COMBAT = /\b(combat|battles?|boss(es)?|fight(s|ing)?|wars?|sieges?|skirmish(es)?|ambush(es)?|duels?|arena|chases?|monsters?)\b/i;
const AMBIENCE = /\b(ambien(ce|t)|ambiance|sounds?|soundscapes?|sfx|effects|noises?|weather|rain|thunder|nature)\b/i;
const PLACES = /\b(caves?|forests?|jungles?|swamps?|wilds|oceans?|seas?|rivers?|storms?|winds?|camp(s|fires?)?|crowds?|sewers?)\b/i;

/** The mood and side a folder's name suggests. `channel` is known when it sits in a Background or Ambience folder. */
export function readName(folder: string, channel?: Channel): { name: string; side: Side; unsure: boolean } {
  const [, base, ending = ''] = ENDING.exec(folder) ?? [];
  const name = base ?? folder;
  const sure = (side: Side) => ({ name, side, unsure: false });
  if (channel === 'ambience') return sure('ambience');
  if (/combat/i.test(ending)) return sure('combat');
  if (channel === 'background') return sure('calm');
  if (/ambien/i.test(ending)) return sure('ambience');
  if (ending) return sure('calm');
  if (AMBIENCE.test(name)) return sure('ambience');
  if (COMBAT.test(name)) return sure('combat');
  // "Forest" may be birdsong or a tune.
  return PLACES.test(name) ? { name, side: 'ambience', unsure: true } : sure('calm');
}

const CHANNELS: Record<string, Channel> = { background: 'background', backgrounds: 'background', ambience: 'ambience', ambiance: 'ambience' };
const PLAYER = 'music player/';

/** Every folder of songs. The shared library only counts what is in its Music Player folder; a chosen folder counts whole. */
export function readFolders(files: LibraryFile[], saved: Record<string, Sorting> = {}): MusicGroup[] {
  const songs = files.filter((f) => f.kind === 'audio');
  // A chosen folder may hold just one folder with the moods inside it, so start below what all its songs share.
  const shared = new Map<string, string[]>();
  for (const f of songs) {
    if (f.from !== 'music') continue;
    const dirs = f.rel.split('/').slice(0, -1);
    const so = shared.get(dirs[0]);
    if (!so) shared.set(dirs[0], dirs);
    else {
      const end = so.findIndex((d, i) => d !== dirs[i]);
      if (end >= 0) shared.set(dirs[0], so.slice(0, end));
    }
  }
  const groups = new Map<string, MusicGroup>();
  const seen = new Set<string>();
  for (const f of songs) {
    let dirs = f.rel.split('/').slice(0, -1);
    let key: string, folder: string, sub: string | undefined, channel: Channel | undefined;
    if (f.from) {
      const top = dirs[0];
      const at = f.from === 'music' ? dirs.slice(0, 3).findIndex((d) => CHANNELS[d.toLowerCase()]) : -1;
      const depth = at >= 0 ? at + 1 : f.from === 'added' ? 1 : shared.get(top)!.length;
      channel = CHANNELS[dirs[at]?.toLowerCase()];
      folder = dirs[depth] ?? dirs[depth - 1];
      sub = dirs[depth + 1];
      key = f.from + '/' + dirs.slice(0, depth + 1).join('/');
    } else {
      const start = f.rel.toLowerCase().indexOf(PLAYER);
      if (start < 0) continue;
      dirs = f.rel.slice(start + PLAYER.length).split('/').slice(0, -1);
      channel = CHANNELS[dirs[0]?.toLowerCase()];
      if (!channel) continue;
      folder = dirs[1] ?? 'Unsorted';
      sub = dirs[2];
      key = `${channel}/${folder}`;
    }
    // The same song can arrive twice, through the shared library and a folder chosen inside it.
    const id = f.path?.toLowerCase() || f.url;
    if (seen.has(id)) continue;
    seen.add(id);
    let g = groups.get(key);
    if (!g) {
      const guess = readName(folder, channel), own = saved[key] ?? {};
      const side = own.side ?? guess.side;
      g = {
        key, name: own.name?.trim() || guess.name, side, channel: side === 'ambience' ? 'ambience' : 'background',
        hidden: !!own.hidden, unsure: guess.unsure && !own.side, tracks: [], playlists: [],
      };
      groups.set(key, g);
    }
    const track = { name: stem(f.rel), url: f.url, rel: f.rel };
    if (!sub) g.tracks.push(track);
    else {
      let list = g.playlists.find((p) => p.name === sub);
      if (!list) g.playlists.push((list = { key: `${key}/${sub}`, name: sub, tracks: [] }));
      list.tracks.push(track);
    }
  }
  const list = [...groups.values()];
  for (const g of list) {
    g.tracks.sort((a, b) => natural(a.name, b.name));
    g.playlists.sort((a, b) => natural(a.name, b.name));
  }
  return list.sort((a, b) => natural(a.name, b.name));
}

export const songsOf = (g: MusicGroup): Track[] => [...g.tracks, ...g.playlists.flatMap((p) => p.tracks)];

/** Moods by name, each with the folders on its sides. */
export function readMoods(groups: MusicGroup[]): Mood[] {
  const moods = new Map<string, Mood>();
  for (const g of groups) {
    const id = g.name.toLowerCase();
    let m = moods.get(id);
    if (!m) moods.set(id, (m = { name: g.name, calm: [], combat: [], ambience: [] }));
    m[g.side].push(g);
  }
  return [...moods.values()].sort((a, b) => natural(a.name, b.name));
}

/** "A Magic Cave - The Witcher 3" is a title and where it comes from. */
export function splitTitle(name: string): [title: string, source: string] {
  const at = name.indexOf(' - ');
  return at > 0 ? [name.slice(0, at), name.slice(at + 3)] : [name, ''];
}

/** The song before or after this one, going round at the ends. */
export function neighbour<T extends { rel: string }>(list: T[], rel: string, by: 1 | -1): T | undefined {
  const at = list.findIndex((t) => t.rel === rel);
  return at < 0 ? list[0] : list[(at + by + list.length) % list.length];
}

/** The folder an added song goes in, named so that readName puts it on the right side of its mood. */
export const folderFor = (mood: string, side: Side) =>
  side === 'combat' ? `${mood} - Combat` : side === 'ambience' ? `${mood} - Ambience` : COMBAT.test(mood) || AMBIENCE.test(mood) || PLACES.test(mood) ? `${mood} - Background` : mood;

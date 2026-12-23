// The shared library folder (for example F:\Obsidian\Vault Assets): music for the
// soundbar and the rules glossary, read in place and never copied into a world.
import { api, type LibraryFile } from '../api';
import { readRule, withoutRepeats, type RuleNote } from './ruleSearch';

export type Channel = 'background' | 'ambience';
export interface Track {
  name: string;
  url: string;
  /** Path inside the shared library, the same on every computer. */
  rel: string;
}
/** A group folder, such as "Boss - Combat" or "Town & Indoors". Subfolders are playlists. */
export interface MusicGroup {
  key: string;
  name: string;
  channel: Channel;
  tracks: Track[];
  playlists: { key: string; name: string; tracks: Track[] }[];
}
export interface RuleFile {
  name: string;
  category: string;
  url: string;
}

const MUSIC = 'music player/';
const CHANNEL_DIR: Record<string, Channel> = { background: 'background', ambience: 'ambience' };
const stem = (p: string) => p.slice(p.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '');
const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

class Library {
  files = $state.raw<LibraryFile[]>([]);
  status = $state<'idle' | 'loading' | 'ready'>('idle');

  /** What each rule note says, by url, for searching. Filled in by readRules. */
  ruleNotes = $state.raw<Map<string, RuleNote>>(new Map());
  reading = $state(false);
  private readFor: LibraryFile[] | null = null;

  /** Read every rule note once. One that can't be read is still found by name. */
  async readRules() {
    await this.load();
    const files = this.files;
    if (this.status !== 'ready' || this.readFor === files) return;
    this.readFor = files;
    this.reading = true;
    const found = new Map<string, RuleNote>();
    const queue = [...this.rules];
    const worker = async () => {
      for (let rule = queue.pop(); rule; rule = queue.pop()) {
        try {
          const response = await fetch(rule.url);
          const text = response.ok ? await response.text() : '';
          // An index page only lists the names of other rules.
          if (text && !/^---\r?\n(?:(?!---).*\n)*?type: reference\b/.test(text)) found.set(rule.url, readRule(text));
        } catch { /* found by name only */ }
      }
    };
    await Promise.all(Array.from({ length: 8 }, worker));
    // Another library may have been opened while this one was being read.
    if (this.readFor !== files) return;
    this.ruleNotes = found;
    this.reading = false;
  }

  async load(force = false) {
    if (this.status !== 'idle' && !force) return;
    this.status = 'loading';
    try {
      this.files = await api.listLibrary();
    } catch {
      this.files = [];
    }
    this.status = 'ready';
  }

  /** Music Player/<Background|Ambience>/<Group>/tracks, with deeper folders as playlists (as the Wayfarer soundboard reads it). */
  music = $derived.by((): MusicGroup[] => {
    const groups = new Map<string, MusicGroup>();
    for (const f of this.files) {
      if (f.kind !== 'audio') continue;
      const rel = f.rel.toLowerCase();
      const at = rel.indexOf(MUSIC);
      if (at < 0) continue;
      const parts = f.rel.slice(at + MUSIC.length).split('/');
      const channel = CHANNEL_DIR[parts[0]?.toLowerCase()];
      if (!channel || parts.length < 2) continue;
      const gname = parts.length === 2 ? 'Unsorted' : parts[1];
      const key = `${channel}/${gname}`;
      const g = groups.get(key) ?? { key, name: gname, channel, tracks: [], playlists: [] };
      groups.set(key, g);
      const track = { name: stem(f.rel), url: f.url, rel: f.rel };
      if (parts.length <= 3) g.tracks.push(track);
      else {
        const pkey = `${key}/${parts[2]}`;
        let pl = g.playlists.find((p) => p.key === pkey);
        if (!pl) g.playlists.push((pl = { key: pkey, name: parts[2], tracks: [] }));
        pl.tracks.push(track);
      }
    }
    const list = [...groups.values()];
    for (const g of list) {
      g.tracks.sort((a, b) => natural(a.name, b.name));
      g.playlists.sort((a, b) => natural(a.name, b.name));
    }
    return list.sort((a, b) => natural(a.name, b.name));
  });

  /** Rules/<Category>/<Rule>.md */
  rules = $derived.by((): RuleFile[] => {
    const out: RuleFile[] = [];
    for (const f of this.files) {
      if (f.kind !== 'text') continue;
      const m = /(?:^|\/)rules\/(?:(.+)\/)?([^/]+)\.md$/i.exec(f.rel);
      if (m) out.push({ name: m[2], category: m[1]?.split('/').pop() ?? 'General', url: f.url });
    }
    return out.sort((a, b) => natural(a.name, b.name));
  });

  /** The rules to list: each one once. Links can still open any note. */
  listed = $derived(withoutRepeats(this.rules, (r) => this.ruleNotes.get(r.url)));
}

export const library = new Library();

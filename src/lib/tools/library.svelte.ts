// Files the app reads in place: the shared library folder (for example F:\Obsidian\Vault Assets)
// with music and the rules glossary, folders of songs chosen in the Soundbar, and songs added to the world.
import { api, type LibraryFile } from '../api';
import { app } from '../store.svelte';
import { natural, readFolders, type Sorting } from './moods';
import { readRule, withoutRepeats, type RuleNote } from './ruleSearch';

export interface RuleFile {
  name: string;
  category: string;
  url: string;
}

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

  private loadedFor: string | null = null;
  async load(force = false) {
    // Added songs belong to a world, so opening another one reads again.
    const world = app.worldPath;
    if (this.status !== 'idle' && this.loadedFor === world && !force) return;
    this.loadedFor = world;
    if (!this.files.length) this.status = 'loading';
    const files = await api.listLibrary().catch(() => []);
    if (this.loadedFor !== world) return;
    this.files = files;
    this.status = 'ready';
  }

  /** Every folder of songs, as sorted by its name and by the user. */
  music = $derived(readFolders(this.files, app.settings.soundFoldersV1 as Record<string, Sorting> | undefined));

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

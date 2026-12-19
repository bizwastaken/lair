// App-wide state (Svelte 5 runes). Components read `app` directly and call
// the actions below; all persistence goes through `api`.

import { pageFields } from './props/fields';
import type { Draw } from './tools/rollTables';
import { api, type DeviceConfig } from './api';
import type { Page, PageSummary, PageType, Settings } from './types';
import { PARTY_FIELDS, STARTER_TYPES } from './seed';
import { joinSections, splitSections, templateProps, templatesFor, type Template } from './templates';
import { DEFAULT_CALENDAR, fmtIso, parseDate, type Calendar, type GDate } from './calendar';

export type View =
  | { name: 'home' }
  | { name: 'page'; id: string; edit?: boolean }
  | { name: 'type'; id: string }
  | { name: 'graph'; tab?: string }
  | { name: 'timeline' }
  | { name: 'boards' }
  | { name: 'board'; id: string }
  | { name: 'maps' }
  | { name: 'map'; id: string }
  | { name: 'sidekick' }
  | { name: 'table' }
  | { name: 'settings'; tab?: string };

class AppState {
  ready = $state(false);
  // Shared between Home and the full Sidekick screen, never written to a world.
  sidekick = $state({ source: '', history: [] as Draw[] });
  /** Folder of the open world, or null when none is open (desktop only). */
  worldPath = $state<string | null>(null);
  device = $state<DeviceConfig>({ last: null, recent: [], library: null });
  settings = $state<Settings>({});
  types = $state<PageType[]>([]);
  pages = $state<PageSummary[]>([]);
  view = $state<View>({ name: 'home' });
  history = $state<View[]>([]);
  paletteOpen = $state(false);
  /** Page shown full screen to players (secrets hidden), or null. */
  playerView = $state<string | null>(null);
  /** Page open in the right-hand split pane, if any. */
  split = $state<string | null>(null);
  /** Template gallery, optionally filtered to one type. */
  gallery = $state<null | { typeId: string | null }>(null);
  toast = $state<{ text: string; kind: 'info' | 'error' } | null>(null);

  typeById = $derived(new Map(this.types.map((t) => [t.id, t])));
  pageById = $derived(new Map(this.pages.map((p) => [p.id, p])));
  pageByTitle = $derived(new Map(this.pages.map((p) => [p.title.toLowerCase(), p])));
  recent = $derived([...this.pages].sort((a, b) => b.updated - a.updated).slice(0, 8));
  pinned = $derived(this.pages.filter((p) => p.pinned));
  /** The world's in-world calendar (imported from Calendarium or edited in Settings). */
  calendar = $derived<Calendar>({ ...DEFAULT_CALENDAR, ...((this.settings.calendar as Partial<Calendar>) ?? {}) });
  /** The in-world "today". */
  today = $derived<GDate>(parseDate(this.settings.today) ?? { year: 1, month: 0, day: 1 });
  /** Pages with an in-world date, for the calendar and timeline. */
  dated = $derived(
    this.pages
      .map((p) => ({ page: p, start: parseDate(p.date), end: parseDate(p.end) }))
      .filter((d): d is { page: PageSummary; start: GDate; end: GDate | null } => !!d.start),
  );

  customTemplates = $derived<Template[]>(((this.settings.templates as Template[]) ?? []).map((t) => ({ ...t, custom: true })));

  templatesFor(typeId: string | null) {
    return templatesFor(typeId, this.customTemplates);
  }

  openGallery(typeId: string | null = null) {
    this.paletteOpen = false;
    this.gallery = { typeId };
  }

  createFrom(t: Template) {
    return this.newPage(t.typeId, '', { subtype: t.subtype ?? '', body: t.body, props: templateProps(t) });
  }

  /** Save a page's body as a reusable template. Prompts are kept; written text is dropped. */
  async saveTemplate(page: Page, name: string, keepText: boolean) {
    const body = keepText ? page.body : joinSections(splitSections(page.body).map((s) => ({ ...s, content: '' })));
    const t: Template = { id: `mine-${Date.now().toString(36)}`, name, typeId: page.type_id, subtype: page.subtype || undefined, description: `Saved from ${page.title}.`, body, fields: pageFields(page), custom: true };
    const list = ((this.settings.templates as Template[]) ?? []).concat(t);
    await this.setSetting('templates', list);
    this.notify(`Saved “${name}” to your templates.`);
  }

  async deleteTemplate(id: string) {
    await this.setSetting('templates', ((this.settings.templates as Template[]) ?? []).filter((t) => t.id !== id));
  }

  setToday(d: GDate) {
    return this.setSetting('today', fmtIso(d));
  }

  async init() {
    this.device = await api.deviceConfig();
    if (this.device.last) {
      try {
        await this.openWorld(this.device.last);
      } catch {
        // The USB may be unplugged: fall back to the world picker.
        this.worldPath = null;
      }
    }
    this.ready = true;
  }

  async openWorld(folder: string) {
    this.settings = await api.openWorld(folder);
    this.sidekick = { source: '', history: [] };
    this.worldPath = folder;
    this.view = { name: 'home' };
    this.history = [];
    await this.refresh();
    this.device = await api.deviceConfig();
  }

  async closeWorld() {
    await api.closeWorld();
    this.sidekick = { source: '', history: [] };
    this.split = null;
    this.worldPath = null;
    this.types = [];
    this.pages = [];
    this.settings = {};
    this.device = await api.deviceConfig();
  }

  async refresh() {
    let [types, pages] = await Promise.all([api.listTypes(), api.listPages()]);
    // Worlds made before party cards existed get the party fields added once.
    const ch = types.find((t) => t.id === 'character');
    if (ch && !ch.fields.some((f) => f.key === 'player')) {
      await api.saveType({ ...ch, fields: [...ch.fields, ...PARTY_FIELDS] });
      types = await api.listTypes();
    } else if (ch && ch.fields.some((f) => f.key === 'player' && !f.subtypes)) {
      // Party fields only show on party members.
      const party = new Set(PARTY_FIELDS.map((f) => f.key));
      await api.saveType({ ...ch, fields: ch.fields.map((f) => (party.has(f.key) && !f.subtypes ? { ...f, subtypes: ['Party member'] } : f)) });
      types = await api.listTypes();
    }
    // Events learned to be periods (an end date) after v0.1.
    const ev = types.find((t) => t.id === 'event');
    if (ev && !ev.fields.some((f) => f.key === 'fc-end')) {
      const fields = [...ev.fields];
      const at = fields.findIndex((f) => f.key === 'fc-date') + 1;
      fields.splice(at, 0, { key: 'fc-end', label: 'Ends (for periods)', kind: 'gamedate' });
      await api.saveType({ ...ev, fields });
      types = await api.listTypes();
    }
    this.types = types;
    this.pages = pages;
  }

  async setSetting(key: string, value: unknown) {
    this.settings = { ...this.settings, [key]: value };
    await api.setSetting(key, value);
  }

  /** Finish onboarding: save answers and seed starter types once. */
  async createWorld(answers: { name: string; genre: string; purpose: string }) {
    if (!this.types.length) for (const t of STARTER_TYPES) await api.saveType(t);
    await this.setSetting('name', answers.name);
    await this.setSetting('genre', answers.genre);
    await this.setSetting('purpose', answers.purpose);
    await this.setSetting('onboarded', true);
    await this.refresh();
  }

  go(v: View) {
    this.history = [...this.history.slice(-30), this.view];
    this.view = v;
    this.paletteOpen = false;
  }

  openSplit(id: string) {
    this.split = id;
  }

  /** Ctrl/Cmd or Shift click opens a page in the split pane instead. */
  openPage(id: string, e?: MouseEvent) {
    if (e && (e.ctrlKey || e.metaKey || e.shiftKey)) this.openSplit(id);
    else this.go({ name: 'page', id });
  }

  back() {
    const prev = this.history.at(-1);
    if (!prev) return;
    this.history = this.history.slice(0, -1);
    this.view = prev;
  }

  openTitle(title: string) {
    const p = this.pageByTitle.get(title.trim().toLowerCase());
    if (p) this.go({ name: 'page', id: p.id });
    else this.newPage(this.types[0]?.id ?? 'lore', title.trim());
  }

  async newPage(typeId: string, title = '', extra: Partial<Page> = {}) {
    const type = this.typeById.get(typeId);
    const name = title || `New ${type?.name ?? 'page'}`;
    const p = await api.savePage({ type_id: typeId, title: name, body: type?.body_template ?? '', ...extra });
    await this.refresh();
    this.go({ name: 'page', id: p.id, edit: true });
    return p;
  }

  async savePage(p: Partial<Page> & { type_id: string; title: string }) {
    const saved = await api.savePage(p);
    await this.refresh();
    return saved;
  }

  async deletePage(id: string) {
    await api.deletePage(id);
    if (this.split === id) this.split = null;
    await this.refresh();
    this.view = { name: 'home' };
  }

  /** Turn a stored image reference (data URL, web URL or world-relative path) into a loadable URL. */
  asset(src: string | undefined | null): string {
    if (!src) return '';
    if (/^(data:|https?:|blob:|asset:)/.test(src)) return src;
    return this.worldPath ? api.assetUrl(this.worldPath, src) : src;
  }

  notify(text: string, kind: 'info' | 'error' = 'info') {
    this.toast = { text, kind };
    setTimeout(() => {
      if (this.toast?.text === text) this.toast = null;
    }, 3200);
  }
}

export const app = new AppState();

// Browser fallback that mirrors src-tauri/src/db.rs, stored in localStorage.
// Used for UI development and previews only; the desktop app uses SQLite.

import type { LairApi } from './index';
import type { Board, Page, PageSummary, PageType, Relation, Settings, WorldMap } from '../types';
import { extractLinks } from '../links';

interface Store {
  settings: Settings;
  types: PageType[];
  pages: Page[];
  relations: Relation[];
  boards?: Board[];
  maps?: WorldMap[];
}

const KEY = 'lair-world-v1';

function load(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* fall through */
  }
  return { settings: {}, types: [], pages: [], relations: [] };
}

let db = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(db));
const uid = () => crypto.randomUUID();

function summary(p: Page): PageSummary {
  const { id, type_id, title, subtype, parent_id, icon, banner, summary, pinned, updated } = p;
  const str = (v: unknown) => (v == null ? '' : String(v));
  return { id, type_id, title, subtype, parent_id, icon, banner, summary, pinned, updated, date: str(p.props['fc-date']), end: str(p.props['fc-end']), obsidian_path: str(p.props.obsidian_path) };
}

const byTitle = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });

function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

export const localApi: LairApi = {
  backend: 'browser',
  async deviceConfig() {
    return { last: 'browser', recent: ['browser'], library: null };
  },
  async openWorld() {
    return structuredClone(db.settings);
  },
  async closeWorld() {},
  async pickFolder() {
    return null;
  },
  async setLibrary() {
    return { last: 'browser', recent: ['browser'], library: null };
  },
  async importObsidian() {
    throw 'Importing needs the desktop app.';
  },
  assetUrl: (_w, rel) => rel,
  async listLibrary() {
    // Browser previews can drop a library-dev.json listing into public/.
    try {
      const r = await fetch('library-dev.json');
      return r.ok ? await r.json() : [];
    } catch {
      return [];
    }
  },
  async getSettings() {
    return structuredClone(db.settings);
  },
  async setSetting(key, value) {
    db.settings[key] = value;
    save();
  },
  async listTypes() {
    return structuredClone(db.types).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  },
  async saveType(t) {
    const copy = { ...t, id: t.id || uid() };
    db.types = db.types.filter((x) => x.id !== copy.id).concat(copy);
    save();
    return copy;
  },
  async deleteType(id) {
    const used = db.pages.filter((p) => p.type_id === id).length;
    if (used) throw `${used} pages still use this type. Move or delete them first.`;
    db.types = db.types.filter((t) => t.id !== id);
    save();
  },
  async listPages() {
    return db.pages.map(summary).sort(byTitle);
  },
  async getPage(id) {
    const p = db.pages.find((x) => x.id === id);
    return p ? structuredClone(p) : null;
  },
  async savePage(input) {
    const now = Date.now();
    const existing = input.id ? db.pages.find((x) => x.id === input.id) : undefined;
    const p: Page = {
      id: input.id || uid(),
      type_id: input.type_id,
      title: input.title,
      subtype: input.subtype ?? '',
      parent_id: input.parent_id ?? null,
      icon: input.icon ?? '',
      banner: input.banner ?? '',
      summary: input.summary ?? '',
      props: input.props ?? {},
      body: input.body ?? '',
      pinned: input.pinned ?? false,
      created: existing?.created || input.created || now,
      updated: now,
    };
    db.pages = db.pages.filter((x) => x.id !== p.id).concat(p);
    save();
    return structuredClone(p);
  },
  async deletePage(id) {
    db.pages = db.pages.filter((p) => p.id !== id).map((p) => (p.parent_id === id ? { ...p, parent_id: null } : p));
    db.relations = db.relations.filter((r) => r.a !== id && r.b !== id);
    save();
  },
  async backlinks(id) {
    const target = db.pages.find((p) => p.id === id);
    if (!target) return [];
    const t = target.title.toLowerCase();
    return db.pages
      .filter((p) => p.id !== id && extractLinks(p.body, p.props).includes(t))
      .map(summary)
      .sort(byTitle);
  },
  async search(q, limit = 20) {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return db.pages
      .map((p) => {
        const hay = [p.title, p.summary, p.body].map((s) => s.toLowerCase());
        if (!terms.every((t) => hay.some((h) => h.includes(t)))) return null;
        const score = terms.reduce((s, t) => s + (hay[0].includes(t) ? 10 : 0) + (hay[1].includes(t) ? 4 : 0) + (hay[2].includes(t) ? 1 : 0), 0);
        const i = hay[2].indexOf(terms[0]);
        const raw = i >= 0 ? p.body.slice(Math.max(0, i - 40), i + 80) : p.summary;
        const snippet = escapeHtml(raw).replace(new RegExp(terms[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), (m) => `<mark>${m}</mark>`);
        return { hit: { id: p.id, title: p.title, type_id: p.type_id, snippet }, score };
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.hit);
  },
  async graph() {
    const nodes = db.pages.map(summary);
    const ids = new Map(db.pages.map((p) => [p.title.toLowerCase(), p.id]));
    const edges: [string, string][] = [];
    for (const p of db.pages) {
      for (const l of extractLinks(p.body, p.props)) {
        const d = ids.get(l);
        if (d && d !== p.id) edges.push([p.id, d]);
      }
    }
    for (const r of db.relations) edges.push([r.a, r.b]);
    return { nodes, edges };
  },
  async listRelations(page) {
    return structuredClone(db.relations.filter((r) => !page || r.a === page || r.b === page));
  },
  async saveRelation(r) {
    const rel: Relation = { id: r.id || uid(), a: r.a, b: r.b, label: r.label ?? '', attitude: r.attitude ?? 'neutral', note: r.note ?? '' };
    db.relations = db.relations.filter((x) => x.id !== rel.id).concat(rel);
    save();
    return rel;
  },
  async deleteRelation(id) {
    db.relations = db.relations.filter((r) => r.id !== id);
    save();
  },
  async listBoards() {
    return (db.boards ?? [])
      .map((b) => ({ id: b.id, name: b.name, updated: b.updated, nodes: b.data?.nodes?.length ?? 0 }))
      .sort((a, b) => b.updated - a.updated);
  },
  async getBoard(id) {
    const b = (db.boards ?? []).find((x) => x.id === id);
    return b ? structuredClone(b) : null;
  },
  async saveBoard(input) {
    const b: Board = { id: input.id || uid(), name: input.name, data: input.data ?? { nodes: [], edges: [] }, updated: Date.now() };
    db.boards = (db.boards ?? []).filter((x) => x.id !== b.id).concat(b);
    save();
    return structuredClone(b);
  },
  async deleteBoard(id) {
    db.boards = (db.boards ?? []).filter((b) => b.id !== id);
    save();
  },
  async listMaps() {
    return (db.maps ?? [])
      .map((m) => ({ id: m.id, name: m.name, image: m.image, updated: m.updated, pins: m.data?.pins?.length ?? 0 }))
      .sort((a, b) => a.name.localeCompare(b.name));
  },
  async getMap(id) {
    const m = (db.maps ?? []).find((x) => x.id === id);
    return m ? structuredClone(m) : null;
  },
  async saveMap(input) {
    const m: WorldMap = { id: input.id || uid(), name: input.name, image: input.image ?? '', data: input.data ?? { pins: [] }, updated: Date.now() };
    db.maps = (db.maps ?? []).filter((x) => x.id !== m.id).concat(m);
    save();
    return structuredClone(m);
  },
  async deleteMap(id) {
    db.maps = (db.maps ?? []).filter((m) => m.id !== id);
    save();
  },
};

/** Wipe the browser copy (dev only). */
export function resetLocal() {
  localStorage.removeItem(KEY);
  db = load();
}

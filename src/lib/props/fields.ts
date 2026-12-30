// Page properties: the type's fields, fields added to just this page (kept in
// props._fields), and any other keys (usually imported Obsidian frontmatter),
// shown with a kind guessed from their value.

import { parseYearly } from '../calendar.ts';
import { retired } from './retired.ts';
import type { Field, FieldKind, Page, PageType } from '../types';

/** Keys Lair keeps for itself and never shows as properties. */
const HIDDEN = new Set(['_gmBanner', '_fields', 'obsidian_path', 'summary', 'title', 'type', 'kind', 'cssclasses', 'cssclass', 'banner', 'art', 'image', 'cover', 'icon', 'parent', 'fc-category', 'fc-display-name', 'aliases']);

export const KIND_INFO: { kind: FieldKind; label: string; icon: string; ref?: boolean }[] = [
  { kind: 'text', label: 'Text', icon: 'file-text' },
  { kind: 'longtext', label: 'Long text', icon: 'scroll-text' },
  { kind: 'number', label: 'Number', icon: 'dices' },
  { kind: 'checkbox', label: 'Checkbox', icon: 'check' },
  { kind: 'select', label: 'Choice', icon: 'chevron-down' },
  { kind: 'list', label: 'List', icon: 'layers' },
  { kind: 'gamedate', label: 'In-world date', icon: 'calendar-days' },
  { kind: 'date', label: 'Real date', icon: 'hourglass' },
  { kind: 'link', label: 'Reference', icon: 'link', ref: true },
  { kind: 'links', label: 'References', icon: 'network', ref: true },
];

export const keyFor = (label: string) =>
  label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'property';

const prettify = (key: string) => key.replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export function guessKind(v: unknown, key = ''): FieldKind {
  if (typeof v === 'boolean') return 'checkbox';
  if (typeof v === 'number') return 'number';
  if (Array.isArray(v)) return v.length && v.every((x) => /^\[\[.*\]\]$/.test(String(x).trim())) ? 'links' : 'list';
  const s = String(v ?? '');
  if (/^\[\[.*\]\]$/.test(s.trim())) return 'link';
  if (parseYearly(s)) return 'gamedate';
  if (/^-?\d{1,5}-\d{1,2}-\d{1,2}$/.test(s.trim())) return /^(date|created|modified|updated|played|real[-_ ]?date)$/i.test(key) ? 'text' : 'gamedate';
  return s.length > 80 || s.includes('\n') ? 'longtext' : 'text';
}

export function pageFields(page: Page): Field[] {
  const f = page.props._fields;
  return Array.isArray(f) ? (f as Field[]) : [];
}

/** Every property to show on a page, in order: type fields, page fields, other keys. */
export function allFields(page: Page, type: PageType | undefined): (Field & { origin: 'type' | 'page' | 'extra' })[] {
  const out: (Field & { origin: 'type' | 'page' | 'extra' })[] = [];
  const seen = new Set<string>();
  for (const f of type?.fields ?? []) {
    seen.add(f.key);
    if (f.subtypes?.length && !f.subtypes.includes(page.subtype) && !hasValue(page.props[f.key])) continue;
    out.push({ ...f, origin: 'type' });
  }
  for (const f of pageFields(page)) if (!seen.has(f.key) && (!retired(f) || hasValue(page.props[f.key]))) (out.push({ ...f, origin: 'page' }), seen.add(f.key));
  for (const [k, v] of Object.entries(page.props)) {
    if (seen.has(k) || HIDDEN.has(k) || k.startsWith('_') || v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
    if (typeof v === 'object' && !Array.isArray(v)) continue;
    out.push({ key: k, label: prettify(k), kind: guessKind(v, k), origin: 'extra' });
  }
  return out;
}

/** A filled detail that tells the DM nothing new. It stays in All properties. */
export function saysNothing(f: Field, page: Pick<Page, 'props' | 'subtype'>, kind: string): boolean {
  const v = page.props[f.key];
  if (!hasValue(v)) return false;
  const plain = (x: unknown) => String(x).replace(/^\[\[|\]\]$/g, '').trim().toLowerCase();
  if (kind === 'character' && f.key === 'languages') return (Array.isArray(v) ? v : String(v).split(',')).every((x) => plain(x) === 'common');
  if (kind === 'location' && f.key === 'category') return plain(v).replace(/s$/, '') === plain(page.subtype).replace(/s$/, '');
  return false;
}

export function hasValue(v: unknown) {
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'boolean') return true;
  return v != null && String(v).trim() !== '';
}

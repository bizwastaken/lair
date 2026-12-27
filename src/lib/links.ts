// Wikilink helpers shared by the editor, renderer and browser fallback.
// Keep extractLinks in step with extract_links in src-tauri/src/db.rs.

export const WIKILINK = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g;

export function extractLinks(body: string, props: unknown): string[] {
  const out = new Set<string>();
  const scan = (s: string) => {
    for (const m of s.matchAll(WIKILINK)) out.add(m[1].trim().toLowerCase());
  };
  scan(body);
  const walk = (v: unknown) => {
    if (typeof v === 'string') scan(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(props);
  return [...out].sort();
}

/** "[[Yatamon]]" -> "Yatamon"; plain text is returned as is. */
export function linkTitle(s: string): string {
  const m = /^\s*\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]\s*$/.exec(s);
  return m ? m[1].trim() : s.trim();
}

const LINK = /\[\[([^\]|#]+)((?:#[^\]|]*)?(?:\|[^\]]*)?\]\])/g;
/** Characters a [[link]] can't hold. */
export const unlinkable = (title: string) => /[[\]|#\n]/.test(title);

/** Text with every link to one title pointed at another. Headings and shown words are kept.
 *  Keep in step with relink in src-tauri/src/db.rs. */
export function relinkText(text: string, from: string, to: string): string {
  if (!text.includes('[[')) return text;
  const was = from.trim().toLowerCase();
  return text.replace(LINK, (all, title: string, rest: string) => (title.trim().toLowerCase() === was ? '[[' + to + rest : all));
}

/** The same for anything saved as JSON. Returns the value itself when nothing in it links there. */
export function relink<T>(value: T, from: string, to: string): T {
  if (typeof value === 'string') return relinkString(value, from, to) as T;
  if (Array.isArray(value)) {
    const next = value.map((v) => relink(v, from, to));
    return next.some((v, i) => v !== value[i]) ? (next as T) : value;
  }
  if (value && typeof value === 'object') {
    let changed = false;
    const next = Object.entries(value).map(([key, v]) => {
      const k = relinkString(key, from, to), n = relink(v, from, to);
      changed ||= k !== key || n !== v;
      return [k, n];
    });
    return changed ? (Object.fromEntries(next) as T) : value;
  }
  return value;
}
/** Replies to a thread are kept under its note and line, written as JSON. */
function relinkString(text: string, from: string, to: string): string {
  if (text.startsWith('["') && text.includes('[[')) {
    try {
      return JSON.stringify(relink(JSON.parse(text), from, to));
    } catch {
      // Ordinary text that only looks like JSON.
    }
  }
  return relinkText(text, from, to);
}

/** Cards on a board. One that shows a note names it without brackets. */
export function relinkCards<T extends { file?: string }>(cards: T[], from: string, to: string): T[] {
  return relink(cards, from, to).map((c) => (c.file?.toLowerCase() === from.trim().toLowerCase() ? { ...c, file: to } : c));
}

/** Places know their note by id, except on older and imported maps. True when a pin changed. */
export function relinkPins(pins: { title?: string; pageId?: string }[], from: string, to: string): boolean {
  let any = false;
  for (const pin of pins) {
    if (pin.pageId || !pin.title) continue;
    const title = pin.title.trim().toLowerCase() === from.trim().toLowerCase() ? to : relinkText(pin.title, from, to);
    if (title !== pin.title) (pin.title = title), (any = true);
  }
  return any;
}

export function asLink(title: string): string {
  return title ? `[[${title}]]` : '';
}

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

export function asLink(title: string): string {
  return title ? `[[${title}]]` : '';
}

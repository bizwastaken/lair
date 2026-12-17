// Autolinker: find page titles written in plain text and turn them into
// [[links]]. Code, existing links, comments and URLs are left alone.

const PROTECTED = /```[\s\S]*?```|`[^`\n]*`|\[\[[^\]]*\]\]|%%[\s\S]*?%%|\[[^\]\n]*\]\([^)\n]*\)|https?:\/\/\S+|^#{1,6} .*$/gm;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = (title: string, flags = 'gi') => new RegExp(`(?<![\\p{L}\\p{N}_])${escape(title)}(?![\\p{L}\\p{N}_])`, flags + 'u');

/** Split text into [plain, protected, plain, protected, ...] pieces. */
function pieces(body: string): { text: string; free: boolean }[] {
  const out: { text: string; free: boolean }[] = [];
  let last = 0;
  for (const m of body.matchAll(PROTECTED)) {
    if (m.index! > last) out.push({ text: body.slice(last, m.index), free: true });
    out.push({ text: m[0], free: false });
    last = m.index! + m[0].length;
  }
  if (last < body.length) out.push({ text: body.slice(last), free: true });
  return out;
}

/** Titles mentioned in plain text, with how many times. Longest titles win overlaps. */
export function findMentions(body: string, titles: string[]): { title: string; count: number }[] {
  const free = pieces(body)
    .filter((p) => p.free)
    .map((p) => p.text)
    .join('\n');
  const sorted = [...new Set(titles.filter((t) => t.trim().length >= 4))].sort((a, b) => b.length - a.length);
  let text = free;
  const out: { title: string; count: number }[] = [];
  for (const t of sorted) {
    const re = wordRe(t);
    const n = (text.match(re) ?? []).length;
    if (n) {
      out.push({ title: t, count: n });
      text = text.replace(re, ' ');
    }
  }
  return out.sort((a, b) => a.title.localeCompare(b.title));
}

/** Link the first plain-text mention of `title`, keeping the original wording as the alias when it differs. */
export function linkFirst(body: string, title: string): string {
  const re = wordRe(title, 'i');
  let done = false;
  return pieces(body)
    .map((p) => {
      if (done || !p.free) return p.text;
      return p.text.replace(re, (m) => {
        done = true;
        return m === title ? `[[${title}]]` : `[[${title}|${m}]]`;
      });
    })
    .join('');
}

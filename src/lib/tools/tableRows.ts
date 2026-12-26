// Opens a roll table's Markdown as rows to edit, and writes it back. Anything that isn't a row, such as notes above a list, is kept.
import { cells, clean, interval, parseTables } from './rollTables.ts';

export interface EditRow {
  id: number;
  cells: string[];
  /** How many numbers on the die give this result. */
  weight: number;
  /** Tables rolled with several dice keep their ranges as typed. */
  range: string;
}
export interface EditTable {
  /** Position of its heading in `parts`, or -1 for none. */
  heading: number;
  name: string;
  list: boolean;
  numbered: boolean;
  ranged: boolean;
  /** Header of the dice column, such as d100. */
  dice: string;
  /** Rolled with more than one die, so results are not equally likely. */
  several: boolean;
  labels: string[];
  rows: EditRow[];
}
type Part = { text: string } | { mark: string; table: number } | { table: number };
export interface TableDoc { parts: Part[]; tables: EditTable[]; /** Whether links to other tables are shown as {Name}. */ short: boolean }

let ids = 0;
export const newRow = (columns = 1): EditRow => ({ id: ++ids, cells: Array(columns).fill(''), weight: 1, range: '' });

const link = /\x60table:\s*([^\x60]+?)\s*\x60/gi;
const linked = (text: string) => text.replace(link, '\x60table: $1\x60');
/** Links to other tables, written the short way: {Tavern Names}. */
export const shortLinks = (text: string) => text.replace(link, '{$1}');
const longLinks = (text: string) => text.replace(/\{\s*([^{}]+?)\s*\}/g, '\x60table: $1\x60');

function blank(name = '', heading = -1): EditTable {
  return { heading, name, list: true, numbered: false, ranged: false, dice: 'd', several: false, labels: ['Result'], rows: [newRow()] };
}

/** The table as rows, or null when only its text can show everything in it. */
export function openTable(markdown: string): TableDoc | null {
  const body = markdown.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!body.replace(/^-\s*$/, '').trim()) return { parts: [{ table: 0 }], tables: [blank()], short: true };
  const front = /^---[ \t]*\n[\s\S]*?\n(?:---|\.\.\.)[ \t]*(?:\n|$)/.exec(body)?.[0] ?? '';
  const lines = body.slice(front.length).split('\n');
  const parts: Part[] = front ? [{ text: front.replace(/\n$/, '') }] : [], tables: EditTable[] = [];
  const item = /^(?:([-*+])|\d+[.)])\s+(.+)$/;
  let heading = -1, title = '', mark = '', fence = '';
  const add = (t: Omit<EditTable, 'heading' | 'name'>) => {
    // The heading becomes part of the table once there is a table under it.
    if (heading >= 0) parts[heading] = { mark, table: tables.length };
    tables.push({ ...t, heading, name: title });
    parts.push({ table: tables.length - 1 });
    heading = -1; title = '';
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (fence) {
      if (line.startsWith(fence) && !line.replaceAll(fence[0], '').trim()) fence = '';
      parts.push({ text: lines[i] });
      continue;
    }
    const block = /^(\x60{3,}|~{3,})/.exec(line);
    if (block) fence = block[1];
    const head = !block && /^(#{1,6})\s+(.+)/.exec(line);
    if (head) { heading = parts.length; mark = head[1]; title = head[2]; }
    if (!block && !head && !line.startsWith('>')) {
      const header = cells(line), rule = line.includes('|') && lines[i + 1]?.includes('|') ? cells(lines[i + 1].trim()) : [];
      if (rule.length && header.length === rule.length && rule.every(s => /^:?-+:?$/.test(s))) {
        i++;
        const data: string[][] = [];
        while (lines[i + 1]?.includes('|') && !/^[>#]/.test(lines[i + 1].trim())) data.push(cells(lines[++i].trim()));
        const die = /^(?:dice:\s*)?(\d*)d(\d+|%)$/i.exec(clean(header[0]));
        const ranged = !!die || /^(roll|range|#|dice)$/i.test(clean(header[0])) || data.every(r => interval.test(clean(r[0] ?? '')));
        const number = (s: string) => s === '00' && (!die || die[2] === '%' || die[2] === '100') ? 100 : Number(s);
        const rows = data.map(r => {
          const range = ranged ? clean(r[0] ?? '') : '', m = interval.exec(range), low = m ? number(m[1]) : 0;
          return { low, row: { id: ++ids, cells: r.slice(ranged ? 1 : 0), weight: m ? number(m[2] ?? m[1]) - low + 1 : 1, range } };
        });
        add({ list: false, numbered: false, ranged, dice: ranged ? header[0] : 'd', several: Number(die?.[1] || 1) > 1,
          labels: header.slice(ranged ? 1 : 0), rows: rows.sort((a, b) => a.low - b.low).map(r => r.row) });
        continue;
      }
      const first = item.exec(line);
      if (first) {
        const rows = [first[2]];
        for (let m; (m = item.exec(lines[i + 1]?.trim() ?? '')); i++) rows.push(m[2]);
        add({ ...blank(), numbered: !first[1], rows: rows.map(text => ({ ...newRow(), cells: [text] })) });
        continue;
      }
    }
    parts.push({ text: lines[i] });
  }
  if (!tables.length) return null;
  const all = tables.flatMap(t => t.rows), short = !all.some(r => r.cells.some(c => /[{}]/.test(c)));
  if (short) for (const r of all) r.cells = r.cells.map(shortLinks);
  const doc = { parts, tables, short };
  // Only offer rows when writing them back gives the same results.
  const same = (text: string) => linked(JSON.stringify(parseTables(text)));
  return same(writeTable(doc)) === same(body) ? doc : null;
}

const filled = (t: EditTable) => t.rows.filter(r => r.cells.some(c => c.trim()));
const weight = (r: EditRow) => Math.max(1, Math.floor(Number(r.weight)) || 1);
/** Numbers on the die the table needs. */
export const sides = (t: EditTable) => filled(t).reduce((n, r) => n + weight(r), 0);
/** The rolls that give each row. Empty rows have none. */
export function ranges(t: EditTable): Map<number, string> {
  let next = 1;
  return new Map(filled(t).map(r => {
    const low = next; next += weight(r);
    return [r.id, t.several ? r.range : next - 1 > low ? low + '–' + (next - 1) : String(low)];
  }));
}

function writeOne(t: EditTable, short: boolean): string[] {
  const rows = filled(t), range = ranges(t);
  const plain = (s: string) => { const text = s.replace(/\s+/g, ' ').trim(); return short ? longLinks(text) : text; };
  if (t.list && !t.ranged) return rows.map((r, i) => (t.numbered ? i + 1 + '. ' : '- ') + plain(r.cells[0]));
  if (!rows.length) return [];
  // A pipe splits a cell unless it is inside a [[link|label]].
  const cell = (s: string) => plain(s).replace(/\[\[[^\]]*\]\]|\|/g, m => m === '|' ? '\\|' : m);
  // Without a dice column, a first column of numbers would be read as one.
  const ranged = t.ranged || rows.every(r => interval.test(clean(r.cells[0])));
  const total = sides(t), die = t.several ? t.dice : t.dice.replace(/d(%|\d*)(?=\W*$)/i, (m, n) => n === '%' && total === 100 ? m : 'd' + total);
  const line = (list: string[]) => '| ' + list.join(' | ') + ' |';
  const lead = (s: string) => ranged ? [s] : [];
  return [line([...lead(die), ...t.labels]), line([...lead('---'), ...t.labels.map(() => '---')]),
    ...rows.map(r => line([...lead(range.get(r.id)!), ...r.cells.map(cell)]))];
}

export function writeTable(doc: TableDoc): string {
  return doc.parts.flatMap(p => 'text' in p ? [p.text] : 'mark' in p ? [p.mark + ' ' + (doc.tables[p.table].name.replace(/\s+/g, ' ').trim() || 'Untitled')] : writeOne(doc.tables[p.table], doc.short)).join('\n');
}

/** Add an empty list under its own heading. Returns its position. */
export function addTable(doc: TableDoc, name: string): number {
  const at = doc.tables.length, mark = doc.parts.flatMap(p => 'mark' in p ? [p.mark] : [])[0] ?? '##';
  doc.parts.push({ text: '' }, { mark, table: at }, { text: '' }, { table: at });
  doc.tables.push(blank(name, doc.parts.length - 3));
  return at;
}
/** Remove one list and its heading. */
export function removeTable(doc: TableDoc, at: number) {
  doc.parts = doc.parts.filter(p => !('table' in p) || p.table !== at).map(p => 'table' in p && p.table > at ? { ...p, table: p.table - 1 } : p);
  doc.tables.splice(at, 1);
  doc.tables.forEach((t, i) => t.heading = doc.parts.findIndex(p => 'mark' in p && p.table === i));
}

/** Split pasted text into rows, one for each line. Columns copied from a spreadsheet stay columns. */
export function pastedRows(text: string, columns: number): EditRow[] {
  return text.split(/\r?\n/).map(l => l.trim().replace(/^(?:[-*+•]|\d+[.)])\s+/, '')).filter(Boolean).map(l => {
    const row = newRow(columns), found = l.split('\t');
    row.cells = columns > 1 ? row.cells.map((_, i) => i === columns - 1 ? found.slice(i).join(' ') : found[i] ?? '') : [found.join(' ')];
    return row;
  });
}

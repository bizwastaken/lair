// Sidekick reads the selected note only. Keep Markdown as text, including wiki links.
export interface Source {
  key: string;
  name: string;
  folder: string;
  pageId?: string;
  url?: string;
}

export interface Row {
  low: number;
  high: number;
  text: string;
}

export interface Table {
  name: string;
  die: string;
  rows: Row[];
  error?: string;
}

export interface Draw {
  source: string;
  name: string;
  die: string;
  total: number;
  text: string;
}

export function sources(
  pages: readonly { id: string; title: string; subtype: string; obsidian_path?: string }[],
  files: readonly { rel: string; kind: string; url: string }[],
): Source[] {
  const path = /(?:^|\/)roll tables\/(?:(.+)\/)?([^/]+)\.md$/i;
  const out: Source[] = [];
  for (const p of pages) {
    const match = path.exec((p.obsidian_path ?? '').replaceAll('\\', '/'));
    if (match || /^roll table$/i.test(p.subtype) || /^roll table:\s*/i.test(p.title)) {
      out.push({ key: 'page:' + p.id, pageId: p.id, name: p.title.replace(/^roll table:\s*/i, '') || p.title, folder: match?.[1] ?? '' });
    }
  }
  for (const file of files) {
    if (file.kind !== 'text') continue;
    const match = path.exec(file.rel.replaceAll('\\', '/'));
    if (match) out.push({ key: 'file:' + file.rel, url: file.url, name: match[2], folder: match[1] ?? '' });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) || a.folder.localeCompare(b.folder));
}

function cells(line: string): string[] {
  // Both [[page|label]] and the escaped form [[page\|label]] occur in notes.
  const result = [''];
  let link = false;
  for (let i = 0; i < line.length; i++) {
    if (line.startsWith('[[', i)) link = true;
    if (line.startsWith(']]', i)) link = false;
    if (line[i] === '|' && !link) result.push('');
    else {
      if (line.startsWith('\\|', i)) i++;
      result[result.length - 1] += line[i];
    }
  }
  if (line.startsWith('|')) result.shift();
  if (line.endsWith('|') && !result.at(-1)) result.pop();
  return result.map((x) => x.trim());
}

function listTable(name: string, lines: string[]): Table {
  return { name, die: 'd' + lines.length, rows: lines.map((text, i) => ({ low: i + 1, high: i + 1, text })) };
}

const interval = /^(\d+)(?:\s*[-–—]\s*(\d+))?$/;
const clean = (s: string) => s.replace(/[*_\x60]/g, '').trim();

function markdownTable(heading: string, header: string[], data: string[][]): Table {
  const first = clean(header[0]);
  const die = /^(?:dice:\s*)?(\d*)d(\d+|%)$/i.exec(first);
  const ranged = die || /^(roll|range|#|dice)$/i.test(first) || data.every((r) => interval.test(clean(r[0] ?? '')));
  const labels = header.slice(ranged ? 1 : 0);
  const name = heading || labels.join(' / ') || 'Table';
  const fail = (error: string): Table => ({ name, die: '', error, rows: [] });
  if (!data.length || !labels.length || data.some((r) => r.length !== header.length)) return fail('Check the number of columns in each row.');
  const describe = (row: string[]) => row.slice(ranged ? 1 : 0)
    .map((v, i) => v && labels.length > 1 ? labels[i] + ': ' + v : v).filter(Boolean).join(' · ');
  if (data.some((r) => !describe(r))) return fail('Fill in each result before rolling.');
  if (!ranged) return listTable(name, data.map(describe));

  const count = Number(die?.[1] || 1);
  const sides = die?.[2] === '%' ? 100 : Number(die?.[2] || 0);
  if (die && (!count || count > 100 || !sides || sides > 1_000_000)) return fail('Check the dice in the first column.');
  const rows: Row[] = [];
  for (const row of data) {
    const match = interval.exec(clean(row[0]));
    if (!match) return fail('Use numbers or ranges such as 1–3 in the first column.');
    const value = (s: string) => s === '00' && (!die || sides === 100) ? 100 : Number(s);
    const low = value(match[1]), high = value(match[2] ?? match[1]);
    if (low < 1 || high < low || high > 1_000_000) return fail('Check the range ' + row[0] + '.');
    rows.push({ low, high, text: describe(row) });
  }
  rows.sort((a, b) => a.low - b.low);
  let next = count;
  for (const row of rows) {
    if (row.low !== next) return fail(row.low < next ? 'Overlapping or out-of-range rolls at ' + row.low + '.' : 'Missing result for ' + next + '.');
    next = row.high + 1;
  }
  if (die && next - 1 !== sides * count) return fail('Results must cover ' + count + '–' + sides * count + '.');
  return { name, die: die ? (count === 1 ? '' : count) + 'd' + sides : 'd' + (next - 1), rows };
}

/** Parse independent sections. Never interpret YAML, fenced code or quoted callouts as results. */
export function parseTables(markdown: string): Table[] {
  const lines = markdown.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
    .replace(/^---[ \t]*\n[\s\S]*?\n(?:---|\.\.\.)[ \t]*(?:\n|$)/, '').split('\n').map((s) => s.trim());
  const out: Table[] = [];
  let heading = '', fence = '';
  const item = /^(?:[-*+]|\d+[.)])\s+(.+)$/;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (fence) {
      if (line.startsWith(fence) && !line.replaceAll(fence[0], '').trim()) fence = '';
      continue;
    }
    const block = /^(\x60{3,}|~{3,})/.exec(line);
    if (block) { fence = block[1]; continue; }
    if (!line || line.startsWith('>')) continue;
    const title = /^#{1,6}\s+(.+)/.exec(line);
    if (title) { heading = title[1]; continue; }
    if (line.includes('|') && lines[i + 1]?.includes('|')) {
      const header = cells(line);
      const sep = cells(lines[i + 1]);
      if (header.length === sep.length && sep.every((s) => /^:?-+:?$/.test(s))) {
        i++;
        const data: string[][] = [];
        while (lines[i + 1]?.includes('|') && !/^[>#]/.test(lines[i + 1])) data.push(cells(lines[++i]));
        out.push(markdownTable(heading, header, data));
        heading = '';
        continue;
      }
    }
    if (item.test(line)) {
      const entries = [line.match(item)![1]];
      while (lines[i + 1] && item.test(lines[i + 1])) entries.push(lines[++i].match(item)![1]);
      out.push(listTable(heading || 'List', entries));
      heading = '';
    }
  }
  return out;
}

export function draw(table: Table, source: string, roll: (expr: string) => { total: number } | null): Draw | null {
  if (table.error) return null;
  const result = roll(table.die);
  if (!result) return null;
  const row = table.rows.find((r) => result.total >= r.low && result.total <= r.high);
  return row ? { source, name: table.name, die: table.die, total: result.total, text: row.text } : null;
}

/** Obsidian generators can reference other tables or one heading within a note. */
export async function generate(
  source: Source, table: Table, catalog: Source[], read: (source: Source) => Promise<Table[]>,
  roll: (expr: string) => { total: number } | null,
): Promise<Draw> {
  let budget = 64;
  const cache = new Map<string, Table[]>();
  async function expand(src: Source, t: Table, stack: string[]): Promise<Draw> {
    const id = JSON.stringify([src.key, t.name]);
    if (stack.includes(id)) throw new Error('Circular table reference in ' + src.name + '.');
    if (--budget < 0 || stack.length >= 12) throw new Error('Too many nested table rolls.');
    const hit = draw(t, src.name, roll);
    if (!hit) throw new Error(t.error || 'Unable to roll ' + src.name + '.');
    let text = '', start = 0;
    for (const m of hit.text.matchAll(/\x60table:\s*([^\x60]+)\x60/gi)) {
      const [name, section] = m[1].split('#').map((part) => part.trim().toLowerCase());
      let candidates = catalog.filter((s) => s.name.toLowerCase() === name || (s.folder + '/' + s.name).toLowerCase() === name);
      const local = candidates.filter((s) => !!s.pageId === !!src.pageId);
      if (local.length) candidates = local;
      const nearby = candidates.filter((s) => s.folder === src.folder);
      if (nearby.length) candidates = nearby;
      if (candidates.length !== 1) throw new Error((candidates.length ? 'Ambiguous table: ' : 'Missing table: ') + m[1]);
      const target = candidates[0];
      if (!cache.has(target.key)) cache.set(target.key, await read(target));
      const tables = cache.get(target.key)!;
      const sub = section ? tables.find((x) => x.name.toLowerCase() === section) : tables[0];
      if (!sub) throw new Error('Missing table section: ' + m[1]);
      const nested = await expand(target, sub, [...stack, id]);
      text += hit.text.slice(start, m.index) + nested.text;
      start = m.index! + m[0].length;
    }
    return { ...hit, text: text + hit.text.slice(start) };
  }
  return expand(source, table, []);
}

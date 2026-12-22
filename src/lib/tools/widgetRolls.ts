import { generate, parseTables, type Draw, type Source, type Table } from './rollTables.ts';

/** A built-in Sidekick button. Every result comes from the roll table called `name`. */
export interface Tile {
  name: string;
  /** Shown instead of the table name. */
  label?: string;
  icon: string;
  /** Card type and kind for Create note. */
  note?: [type: string, subtype: string];
  /** How many results one click gives. */
  count?: number;
  /** Left off the grid until the DM adds it. */
  extra?: boolean;
}
const beat: [string, string] = ['session','Scene'];

export const tiles: Tile[] = [
  { name:'NPC', icon:'user-round', note:['character','NPC'] },
  { name:'Tavern', icon:'beer', note:['location','Tavern'] },
  { name:'Shop', icon:'store', note:['location','Shop'] },
  { name:'Town', icon:'castle', note:['location','Town'] },
  { name:'Street', icon:'signpost', note:['location','District'] },
  { name:'Temple', icon:'church', note:['location','Temple'] },
  { name:'Dungeon', icon:'skull', note:['location','Dungeon'] },
  { name:'Wilds', icon:'trees', note:['location','Landmark'] },
  { name:'Group', icon:'users', note:['faction',''] },
  { name:'Ship', icon:'ship', note:['location',''] },
  { name:'Book', icon:'book-open', note:['item','Mundane'] },
  { name:'Land', icon:'mountain' },
  { name:'Encounter', icon:'swords' },
  { name:'Loot', icon:'coins' },
  { name:'Rumour', icon:'message-square' },
  { name:'Quest', icon:'flag' },
  { name:'Locations', icon:'map-pin' },
  { name:'Explore', icon:'compass', count:3 },
  { name:'Weather', icon:'wind' },
  { name:'Wild Magic Surge', label:'Wild magic', icon:'sparkles' },
  { name:'Fight', icon:'sword', note:beat, extra:true },
  { name:'Talk', icon:'feather', note:beat, extra:true },
  { name:'Puzzle', icon:'puzzle', note:beat, extra:true },
  { name:'Chase', icon:'route', note:beat, extra:true },
  { name:'Hazard', icon:'flame', note:beat, extra:true },
  { name:'Exploration', label:'Obstacle', icon:'tent', note:beat, extra:true },
  { name:'Clue', icon:'search', extra:true },
  { name:'Twist', icon:'shuffle', extra:true },
  { name:'Villain', icon:'crown', note:['character','NPC'], extra:true },
  { name:'Region', icon:'map', extra:true },
  { name:'Scene', icon:'image', note:beat, extra:true },
  { name:'Opening', icon:'play', note:beat, extra:true },
  { name:'Session Outline', label:'Session', icon:'list-checks', note:['session',''], extra:true },
];
export const builtIn = (name: string) => tiles.find(t => t.name === name);

export function lookup(catalog: Source[], name: string, folder?: string) {
  const matches = catalog.filter(s => s.name.toLowerCase() === name.toLowerCase() &&
    (!folder || s.folder.toLowerCase() === folder.toLowerCase()));
  const world = matches.filter(s => s.pageId);
  if (world.length > 1) throw new Error('Multiple tables named ' + name + '. Rename one of them.');
  // A campaign's own table with the same name as a button never blocks the button.
  const recipe = matches.filter(s => s.folder === 'Generators');
  if (!world.length && !recipe.length && matches.length > 1) throw new Error('Multiple tables named ' + name + '. Rename one of them.');
  return world[0] ?? recipe[0] ?? matches[0];
}

/** What narrows a table down: its headings, or the fixed Kind, Land or Quest at the start of each row. */
const kindOf = (text: string) => /(?:^| · )(?:Kind|Land|Quest): ([^`·]+?)(?= · |$)/.exec(text)?.[1];
export function optionsFor(tables: Table[]): string[] {
  if (tables.length > 1) return tables.map(t => t.name);
  const kinds = tables[0]?.rows.map(r => kindOf(r.text)) ?? [];
  const unique = [...new Set(kinds)];
  return unique.length > 1 && unique.every(k => k !== undefined) ? unique as string[] : [];
}

const labelled = /^([A-Za-z][A-Za-z' ]*): (.+)$/;
const capital = (s: string) => s.replace(/^(\W*)([a-z])/, (_, lead, c) => lead + c.toUpperCase());

export interface Rolled extends Draw {
  /** The result piece by piece, in the order of the table's row. One piece can hold several lines. */
  slots?: string[];
  /** Which pieces come from another table, so they can be rolled again on their own. */
  loose: number[];
  /** The button that made this, so History can bring it back. */
  tile?: string;
  /** The separate results, when one click gives several. */
  set?: Rolled[];
}
type Read = (source: Source) => Promise<Table[]>;
type Roller = Parameters<typeof generate>[4];

function assemble(slots: string[]) {
  const parts: Record<string, string> = {};
  const plain: string[] = [];
  for (const segment of slots.join(' · ').split(' · ')) {
    const pair = labelled.exec(segment);
    if (pair) parts[pair[1]] = capital(pair[2]);
    else plain.push(capital(segment));
  }
  return { text: [...plain, ...Object.entries(parts).map(([label, value]) => label + ': ' + value)].join('\n'),
    ...(Object.keys(parts).length ? { parts } : {}) };
}

/** Roll a table. Pass a previous roll and the pieces to replace, and the rest stays as it is. */
export async function compose(source: Source, option: string, catalog: Source[], read: Read, roll: Roller,
  again?: { hit: Rolled; slots: number[] }): Promise<Rolled> {
  const pick = <T>(items: T[]) => {
    const n = roll('1d' + items.length);
    if (!items.length || !n) throw new Error('No choices available.');
    return items[n.total - 1];
  };
  const tables = await read(source);
  if (!tables.length) throw new Error(source.name + ' has no results yet. Add at least one line to it.');
  const heading = tables.length > 1 && option ? tables.find(t => t.name === option) : undefined;
  const table = again ? tables.find(t => t.name === again.hit.name) : heading ?? (tables.length > 1 ? pick(tables) : tables[0]);
  if (!table) throw new Error(source.name + ' has changed. Roll it again.');
  if (table.error) throw new Error(table.error);
  // Rolling a piece again stays on the same row, so a bakery keeps a bakery's name.
  let total = again?.hit.total;
  if (!again && option && !heading) {
    const rows = table.rows.filter(r => kindOf(r.text) === option);
    if (rows.length) total = pick(rows).low;
  }
  total ??= roll(table.die)?.total;
  const row = table.rows.find(r => total! >= r.low && total! <= r.high);
  if (!row) throw new Error('Unable to roll ' + source.name + '.');
  const pieces = row.text.split(' · ');
  if (again && again.hit.slots?.length !== pieces.length) throw new Error(source.name + ' has changed. Roll it again.');
  const slots: string[] = [];
  for (const [i, text] of pieces.entries()) {
    if (again && !again.slots.includes(i)) { slots.push(again.hit.slots![i]); continue; }
    let first = true;
    const one: Table = { name: table.name, die: 'd1', rows: [{ low: 1, high: 1, text }] };
    slots.push((await generate(source, one, catalog, read, expr => {
      if (!first) return roll(expr);
      first = false;
      return { total: 1 };
    })).text);
  }
  return { source: source.name, name: table.name, die: table.die, total: total!, slots,
    loose: pieces.flatMap((text, i) => /\x60table:/i.test(text) ? [i] : []), ...assemble(slots) };
}

/** The table a piece came from, and its text before rolling. */
export async function originOf(source: Source, hit: Rolled, slot: number, catalog: Source[], read: Read): Promise<Source> {
  const table = (await read(source)).find(t => t.name === hit.name);
  const text = table?.rows.find(r => hit.total >= r.low && hit.total <= r.high)?.text.split(' · ')[slot] ?? '';
  let name = /\x60table:\s*([^\x60#]+)/i.exec(text)?.[1].trim().toLowerCase();
  // An extra such as "Voice" is chosen by one table and filled in by another.
  const label = labelled.exec(hit.slots?.[slot] ?? '')?.[1];
  const find = (n?: string) => n ? catalog.find(s => (s.folder + '/' + s.name).toLowerCase() === n) ?? catalog.find(s => s.name.toLowerCase() === n) : undefined;
  const found = find(name);
  if (!found) return source;
  if (label && !labelled.test(text)) {
    const inner = (await read(found)).flatMap(t => t.rows).find(r => r.text.startsWith(label + ': '));
    name = /\x60table:\s*([^\x60#]+)/i.exec(inner?.text ?? '')?.[1].trim().toLowerCase();
    return find(name) ?? found;
  }
  return found;
}

/** What makes two results the same: the name when there is one, else the whole text. */
export const seenKey = (hit: Draw) => (hit.parts?.Name ?? hit.text).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 120);
export const seenLimit = 80;
/** Roll until something new comes up. A small table that has run out gives its least recent result. */
export async function fresh(make: () => Promise<Rolled>, seen: string[]): Promise<Rolled> {
  let best: Rolled | undefined, age = -1;
  for (let i = 0; i < 25; i++) {
    const hit = await make();
    const at = seen.indexOf(seenKey(hit));
    if (at < 0) return hit;
    if (at > age) { best = hit; age = at; }
  }
  return best!;
}

/** Several results as one roll, so they are copied, saved and reopened together. */
export function together(set: Rolled[]): Rolled {
  return { source: set[0].source, name: set[0].source, die: '', total: 0, loose: [], set,
    text: set.map(h => { const { name, lines } = card(h); return [name, ...lines.map(l => (l.label ? l.label + ': ' : '') + l.text)].filter(Boolean).join('\n'); }).join('\n\n') };
}
/** Roll `count` results that differ from each other and from recent ones. */
export async function several(count: number, make: () => Promise<Rolled>, seen: string[]): Promise<Rolled> {
  const set: Rolled[] = [];
  for (let i = 0; i < count; i++) set.push(await fresh(make, [...set.map(seenKey), ...seen]));
  return together(set);
}

/** One line of a result. `slot` is the piece to roll again, or -1 when it cannot be. */
export interface Line { label: string; text: string; slot: number }
/** The name, and every other line under it. */
export function card(hit: Draw & { slots?: string[]; loose?: number[] }): { name: string; lines: Line[]; slot: number } {
  const line = (text: string, slot: number): Line => {
    const pair = labelled.exec(text);
    return pair ? { label: pair[1], text: capital(pair[2]), slot } : { label: '', text: capital(text), slot };
  };
  // Rolls saved before pieces were kept still show, but only as a whole.
  const all = hit.slots ? hit.slots.flatMap((s, i) => s.split(' · ').map(text => line(text, hit.loose?.includes(i) ? i : -1)))
    : hit.text.split('\n').filter(Boolean).map(text => line(text, -1));
  const name = all.find(l => l.label === 'Name');
  return { name: name?.text ?? '', slot: name?.slot ?? -1, lines: all.filter(l => l !== name) };
}

/** Title and body for a note made from a roll. Everything starts DM-only, so a handout never leaks a secret. */
export function noteFrom(hit: Draw) {
  const lines = hit.text.split('\n').filter(Boolean).map(line => {
    const pair = labelled.exec(line);
    return pair ? '**' + pair[1] + ':** ' + pair[2] : line;
  }).filter(line => !hit.parts?.Name || line !== '**Name:** ' + hit.parts.Name);
  return { title: hit.parts?.Name ?? '', body: ['> [!secret] From Sidekick', lines.map(line => '> ' + line).join('\n>\n')].join('\n') };
}

/** Turn what someone typed into a table: plain lines become one result each. */
export function asTable(text: string) {
  if (parseTables(text).length) return text;
  return text.split('\n').map(l => l.trim()).filter(Boolean).map(l => '- ' + l).join('\n');
}

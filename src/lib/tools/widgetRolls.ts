import { generate, parseTables, type Draw, type Source, type Table } from './rollTables.ts';

/** A tone section that colours a roll. The key is the heading in Tones/<name>, the value its label. */
const toneLabels = { Signs:'Sign', Trouble:'Trouble', Twists:'Twist', Wants:'Wants' } as const;
export interface Tile {
  /** Name of the table this rolls. */
  name: string;
  icon: string;
  /** Shown instead of the table name. */
  label?: string;
  hint?: string;
  /** Adds one line from the chosen tone when the table does not already use it. */
  tone?: keyof typeof toneLabels;
  /** Card type and kind for Create note. */
  note?: [type: string, subtype: string];
}
export interface Moment { name: string; icon: string; lead: Tile; groups: { label: string; tiles: Tile[] }[] }

const npc: Tile = { name:'NPC', icon:'user-round', tone:'Wants', note:['character','NPC'] };
const encounter: Tile = { name:'Encounter', icon:'swords', tone:'Twists', note:['session','Scene'] };
const loot: Tile = { name:'Loot', icon:'coins' };
const dungeon: Tile = { name:'Dungeon', icon:'skull', tone:'Signs', note:['location','Dungeon'] };
const scene = (name: string, icon: string, label?: string): Tile => ({ name, icon, label, note:['session','Scene'] });

/** Three moments of play. Each opens on one main action and a short grid. */
export const moments: Moment[] = [
  { name:'Play', icon:'play', lead:{ ...scene('Scene','sparkles','Set a scene'), hint:'A place, a problem and a twist' }, groups:[
    { label:'Challenge', tiles:[scene('Talk','message-square'), scene('Fight','swords'), scene('Exploration','compass','Explore'),
      scene('Puzzle','puzzle'), scene('Chase','wind'), scene('Hazard','flame')] },
    { label:'Quick answers', tiles:[npc, { name:'Rumour', icon:'message-square' }, loot,
      { name:'Twist', icon:'shuffle' }, { name:'Explore', icon:'flag', label:'Event' }, { name:'Weather', icon:'cloud-sun' }] },
  ] },
  { name:'Prep', icon:'scroll-text', lead:{ name:'Session Outline', icon:'scroll-text', label:'Outline a session', hint:'An opening, three scenes, a clue and a twist', note:['session',''] }, groups:[
    { label:'Fill a gap', tiles:[{ name:'Quest', icon:'flag', tone:'Twists' }, encounter, { name:'Opening', icon:'play', note:['session','Scene'] },
      { name:'Clue', icon:'search' }, { name:'Villain', icon:'skull', tone:'Wants', note:['character','NPC'] }, dungeon] },
  ] },
  { name:'World', icon:'globe', lead:{ name:'Region', icon:'mountain', label:'Start a region', hint:'Land, a town, who holds power and what is wrong' }, groups:[
    { label:'Places', tiles:[{ name:'Town', icon:'castle', tone:'Trouble', note:['location','Town'] }, { name:'Tavern', icon:'beer', tone:'Signs', note:['location','Tavern'] },
      { name:'Shop', icon:'store', tone:'Signs', note:['location','Shop'] }, { name:'Temple', icon:'church', tone:'Signs', note:['location','Temple'] },
      { name:'Street', icon:'signpost', tone:'Signs', note:['location','District'] }, { name:'Wilds', icon:'trees', tone:'Signs', note:['location','Landmark'] }] },
    { label:'People and things', tiles:[npc, { name:'Group', icon:'users', tone:'Wants', note:['faction',''] }, { name:'Land', icon:'mountain', tone:'Trouble' },
      { name:'Ship', icon:'ship', tone:'Signs', note:['location',''] }, { name:'Book', icon:'book-open', note:['item','Mundane'] }, dungeon] },
  ] },
];
/** Kept in reach without adding to the grids. */
export const extras: Tile[] = [{ name:'Locations', icon:'map-pin', label:'Any place', tone:'Signs' }, { name:'Wild Magic Surge', icon:'sparkles' }];
export const tiles: Tile[] = [...new Map([...moments.flatMap(m => [m.lead, ...m.groups.flatMap(g => g.tiles)]), ...extras].map(t => [t.name, t])).values()];

export function lookup(catalog: Source[], name: string, folder?: string) {
  const matches = catalog.filter(s => s.name.toLowerCase() === name.toLowerCase() &&
    (!folder || s.folder.toLowerCase() === folder.toLowerCase()));
  const world = matches.filter(s => s.pageId);
  if ((world.length || matches.length) > 1) throw new Error('Multiple tables named ' + name + '. Choose one in Tables.');
  return world[0] ?? matches[0];
}

// Tones are ordinary roll tables. A table named "Tone: Heist", or one in a Tones folder, joins the list.
export const surprise = 'Surprise me';
const base = 'Classic';
export const toneTemplate = ['Places','Signs','Trouble','Twists','Wants'].map(h => '## ' + h + '\n- ').join('\n\n');
export interface Tone { name: string; source: Source }
export function tonesFor(catalog: Source[]): Tone[] {
  const found = new Map<string, Tone>();
  for (const source of catalog) {
    const custom = /^tone:\s*(.+)$/i.exec(source.name)?.[1];
    if (!custom && !/^tones$/i.test(source.folder)) continue;
    const name = custom ?? source.name;
    if (!found.has(name.toLowerCase()) || source.pageId) found.set(name.toLowerCase(), { name, source });
  }
  return [...found.values()].sort((a, b) => Number(b.name === base) - Number(a.name === base) || a.name.localeCompare(b.name));
}
const genreTones: Record<string, string> = {
  Horror:'Horror', Grimdark:'Horror', 'Dark Fantasy':'Horror', Mythology:'Mythic', Survival:'Survival', 'Post-Apocalyptic':'Survival',
  Cozy:'Whimsy', Gaslamp:'Mystery', 'Dark Academia':'Mystery',
};
/** The saved tone, or one that fits the genre picked when the world was made. */
export function currentTone(saved: unknown, genre: unknown, tones: Tone[]) {
  if (saved === surprise) return surprise;
  const has = (name: unknown) => tones.find(t => t.name === name)?.name;
  return has(saved) ?? has(genreTones[String(genre)]) ?? base;
}

/** Bundled sections of a recipe, such as ancestries or seasons. */
export function optionsFor(catalog: Source[], name: string) {
  const recipe = catalog.find(s => s.folder === 'Generators' && s.name === name);
  const names = recipe?.body && !catalog.some(s => s.pageId && s.name.toLowerCase() === name.toLowerCase()) ? parseTables(recipe.body).map(t => t.name) : [];
  return names.length > 1 ? names : [];
}

const labelled = /^([A-Za-z][A-Za-z ]*): (.+)$/;
const capital = (s: string) => s.replace(/^(\W*)([a-z])/, (_, lead, c) => lead + c.toUpperCase());

export interface Rolled extends Draw {
  /** Lines that can be rerolled on their own. */
  loose: string[];
}
type Read = (source: Source) => Promise<Table[]>;
type Roller = Parameters<typeof generate>[4];

/** Roll a tile in a tone. Pass a previous roll and a label to replace that line and keep the rest. */
export async function compose(tile: Tile, tone: string, option: string, catalog: Source[], read: Read, roll: Roller,
  again?: { hit: Draw; label: string }): Promise<Rolled> {
  const source = lookup(catalog, tile.name);
  if (!source) throw new Error('Missing generator: ' + tile.name);
  const pick = <T>(items: T[]) => {
    const n = roll('1d' + items.length);
    if (!items.length || !n) throw new Error('No choices available.');
    return items[n.total - 1];
  };
  const tones = tonesFor(catalog);
  const chosen = tone === surprise ? pick(tones) : tones.find(t => t.name === tone);
  const classic = catalog.find(s => s.folder === 'Tones' && s.name === base);
  // Recipes name Tones/Classic. Stand the chosen tone in for it, filling any missing section from Classic.
  const toned: Read = async s => {
    const own = await read(s);
    if (!chosen || s !== classic || chosen.source === s) return own;
    const swapped = await read(chosen.source);
    return [...swapped, ...own.filter(t => !swapped.some(x => x.name.toLowerCase() === t.name.toLowerCase()))];
  };

  const tables = await read(source);
  const table = again ? tables.find(t => t.name === again.hit.name)
    : source.pageId ? tables[0] : option ? tables.find(t => t.name === option) : tables.length ? pick(tables) : undefined;
  if (!table) throw new Error('Empty table: ' + tile.name);
  // Rerolling a line stays on the same row, so a bakery keeps a bakery's name.
  let fixed = again?.hit.total;
  const hit = await generate(source, table, catalog, toned, expr => {
    if (fixed === undefined) return roll(expr);
    const total = fixed;
    fixed = undefined;
    return { total };
  });

  const parts: Record<string, string> = {};
  const plain: string[] = [];
  for (const segment of hit.text.split(' · ')) {
    const pair = labelled.exec(segment);
    if (pair) parts[pair[1]] = capital(pair[2]);
    else plain.push(segment);
  }
  const row = table.rows.find(r => hit.total >= r.low && hit.total <= r.high);
  const loose = (row?.text ?? '').split(' · ').flatMap(s => s.includes('`table:') ? labelled.exec(s)?.[1] ?? [] : []);

  if (tile.tone && chosen && chosen.name !== base) {
    const section = (await read(chosen.source)).find(t => t.name.toLowerCase() === tile.tone!.toLowerCase());
    if (section) {
      const label = toneLabels[tile.tone];
      parts[label] = capital((await generate(chosen.source, section, catalog, toned, roll)).text);
      if (!loose.includes(label)) loose.push(label);
    }
  }
  if (again) for (const [label, value] of Object.entries(again.hit.parts ?? {})) if (label !== again.label) parts[label] = value;
  const text = [...plain.map(capital), ...Object.entries(parts).map(([label, value]) => label + ': ' + value)].join('\n');
  return { source: tile.name, name: table.name, die: hit.die, total: hit.total, text, loose, ...(Object.keys(parts).length ? { parts } : {}) };
}

/** Title and body for a note made from a roll. Everything starts DM-only, so a handout never leaks a twist. */
export function noteFrom(hit: Draw) {
  const lines = hit.text.split('\n').filter(Boolean).map(line => {
    const pair = labelled.exec(line);
    return pair ? '**' + pair[1] + ':** ' + pair[2] : line;
  }).filter(line => !hit.parts?.Name || line !== '**Name:** ' + hit.parts.Name);
  return { title: hit.parts?.Name ?? '', body: ['> [!secret] From Sidekick', lines.map(line => '> ' + line).join('\n>\n')].join('\n') };
}

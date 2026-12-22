import { generate, parseTables, type Draw, type Source, type Table } from './rollTables.ts';

/** A tone section that colours a roll. The key is the heading in Tones/<name>, the value its label. */
const toneLabels = { Signs:'Sign', Trouble:'Trouble', Twists:'Twist', Wants:'Wants' } as const;
export interface Tile {
  /** Name of the table this rolls. */
  name: string;
  /** Shown instead of the table name. */
  label?: string;
  /** How it reads after "Give me". */
  say: string;
  /** Lines the players may hear. Every other line stays with the DM. */
  aloud: string[];
  /** Follow-ups: the button text and the tile it draws. */
  next: [text: string, tile: string][];
  /** Listed only when searching or showing everything. */
  more?: boolean;
  /** Rolls plain text that is safe to read out. */
  open?: boolean;
  /** Adds one line from the chosen tone when the table does not already use it. */
  tone?: keyof typeof toneLabels;
  /** Card type and kind for Keep as note. */
  note?: [type: string, subtype: string];
}
const beat: [string, string] = ['session','Scene'];

export const groups: { name: string; tiles: Tile[] }[] = [
  { name:'At the table', tiles:[
    { name:'Scene', say:'a scene', aloud:['Where','Notice'], note:beat, next:[['Who is here?','NPC'],['It turns into a fight','Fight'],['They find something','Clue']] },
    { name:'NPC', label:'Person', say:'a person', aloud:['Look','Job','Quirk'], tone:'Wants', note:['character','NPC'], next:[['Talk it out','Talk'],['They have a job for you','Quest'],['They run','Chase']] },
    { name:'Talk', say:'a tense talk', aloud:['Who','Scene'], note:beat, next:[['It turns into a fight','Fight'],['They run','Chase'],['Add a twist','Twist']] },
    { name:'Fight', say:'a fight', aloud:['Foes','Where','Terrain'], note:beat, next:[['They run','Chase'],['Search the bodies','Loot'],['Add a twist','Twist']] },
    { name:'Puzzle', say:'a puzzle', aloud:['Puzzle','Clue'], note:beat, next:[['What was it guarding?','Loot'],['Someone arrives','NPC'],['It goes wrong','Hazard']] },
    { name:'Chase', say:'a chase', aloud:['Chase','Obstacle'], note:beat, next:[['It turns into a fight','Fight'],['Where does it end?','Scene'],['Add a twist','Twist']] },
    { name:'Twist', say:'a twist', aloud:[], next:[['Who is behind it?','Villain'],['Leave a clue','Clue'],['It turns into a fight','Fight']] },
    { name:'Clue', say:'a clue', aloud:['Clue','Found'], next:[['Where does it lead?','Scene'],['Who is behind it?','Villain'],['Add a twist','Twist']] },
    { name:'Exploration', label:'Exploring', say:'somewhere to explore', aloud:['Where','Notice','Obstacle'], note:beat, more:true, next:[['There is danger','Hazard'],['They find something','Loot'],['Someone is here','NPC']] },
    { name:'Hazard', say:'a hazard', aloud:['Danger'], note:beat, more:true, next:[['Someone needs help','NPC'],['Find another way','Exploration'],['Add a twist','Twist']] },
    { name:'Explore', label:'Event', say:'an event', aloud:['Event'], more:true, next:[['Who is involved?','NPC'],['It turns into a fight','Fight'],['Leave a clue','Clue']] },
    { name:'Rumour', say:'a rumour', aloud:[], open:true, more:true, next:[['Who told them?','NPC'],['Is there a job in it?','Quest'],['Where does it lead?','Scene']] },
    { name:'Loot', say:'some loot', aloud:['Loot','Detail'], more:true, next:[['Someone wants it back','NPC'],['It is trapped','Hazard'],['It holds a clue','Clue']] },
    { name:'Weather', say:'the weather', aloud:[], open:true, more:true, next:[['It turns dangerous','Hazard'],['Find shelter','Tavern'],['Meet a traveller','NPC']] },
    { name:'Wild Magic Surge', label:'Wild magic', say:'a wild magic surge', aloud:[], open:true, more:true, next:[['It goes wrong','Hazard'],['Someone saw it','NPC'],['Add a twist','Twist']] },
  ] },
  { name:'For prep', tiles:[
    { name:'Session Outline', label:'Session', say:'a session', aloud:['Opening'], note:['session',''], next:[['Who is behind it?','Villain'],['Plant a clue','Clue'],['Add a person','NPC']] },
    { name:'Quest', say:'a quest', aloud:['Quest','Job'], tone:'Twists', next:[['Who asks for help?','NPC'],['Who is behind it?','Villain'],['Where does it start?','Opening']] },
    { name:'Villain', say:'a villain', aloud:[], tone:'Wants', note:['character','NPC'], next:[['Who serves them?','Group'],['Where do they hide?','Dungeon'],['Plant a clue','Clue']] },
    { name:'Encounter', say:'an encounter', aloud:['Scene','Place'], tone:'Twists', note:beat, more:true, next:[['It turns into a fight','Fight'],['Who is here?','NPC'],['What do they find?','Loot']] },
    { name:'Opening', say:'an opening', aloud:['Opening','Where','Notice'], note:beat, more:true, next:[['Who is here?','NPC'],['It turns into a fight','Fight'],['Outline the session','Session Outline']] },
    { name:'Dungeon', say:'a dungeon', aloud:['Once'], tone:'Signs', note:['location','Dungeon'], more:true, next:[['Add a puzzle','Puzzle'],['Add a hazard','Hazard'],['Who rules it?','Villain']] },
  ] },
  { name:'For the world', tiles:[
    { name:'Town', say:'a town', aloud:['Known for'], tone:'Trouble', note:['location','Town'], next:[['Find the tavern','Tavern'],['Who holds power?','Group'],['Meet someone','NPC']] },
    { name:'Tavern', say:'a tavern', aloud:['Known for','Guests'], tone:'Signs', note:['location','Tavern'], next:[['Who is here?','NPC'],['Hear a rumour','Rumour'],['It turns into a fight','Fight']] },
    { name:'Group', say:'a group', aloud:[], tone:'Wants', note:['faction',''], next:[['Who leads them?','Villain'],['Meet a member','NPC'],['What do they need?','Quest']] },
    { name:'Region', say:'a region', aloud:['Land','Town','Power'], more:true, next:[['Visit a town','Town'],['Go into the wilds','Wilds'],['Who holds power?','Group']] },
    { name:'Land', say:'some land', aloud:['Land','Detail'], tone:'Trouble', more:true, next:[['Go into the wilds','Wilds'],['Visit a town','Town'],['What is the weather?','Weather']] },
    { name:'Wilds', say:'a wild place', aloud:['Detail'], tone:'Signs', note:['location','Landmark'], more:true, next:[['Explore it','Exploration'],['What lives here?','Encounter'],['What lies beneath?','Dungeon']] },
    { name:'Street', say:'a street', aloud:['Look'], tone:'Signs', note:['location','District'], more:true, next:[['Find a shop','Shop'],['Something happens','Explore'],['Meet someone','NPC']] },
    { name:'Shop', say:'a shop', aloud:['Kind'], tone:'Signs', note:['location','Shop'], more:true, next:[['Who is here?','NPC'],['Hear a rumour','Rumour'],['Is there a job in it?','Quest']] },
    { name:'Temple', say:'a temple', aloud:['Dedicated to','Detail'], tone:'Signs', note:['location','Temple'], more:true, next:[['Who is here?','NPC'],['What lies beneath?','Dungeon'],['Is there a job in it?','Quest']] },
    { name:'Ship', say:'a ship', aloud:['Detail'], tone:'Signs', note:['location',''], more:true, next:[['Who is aboard?','NPC'],['What is it carrying?','Loot'],['What is the weather?','Weather']] },
    { name:'Book', say:'a book', aloud:['Look','About'], note:['item','Mundane'], more:true, next:[['It holds a clue','Clue'],['Who wrote it?','NPC'],['Someone wants it back','Villain']] },
    { name:'Locations', label:'Any place', say:'any place', aloud:['Look','Detail','Once','Known for','Guests','Dedicated to','Kind'], tone:'Signs', more:true, next:[['Who is here?','NPC'],['Something happens','Explore'],['Add a twist','Twist']] },
  ] },
];
export const tiles: Tile[] = groups.flatMap(g => g.tiles);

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

/** Labels that add nothing next to their own line, such as "Where" above a place. */
const plainLabels = new Set(['Where','Notice','Scene','Look','Event','Opening','Foes','Puzzle','Chase','Danger','Challenge','Twist','Loot','Clue','Detail','Sign','Land','Place','Pressure']);
export interface Line { label: string; heading: string; text: string }
/** Split a roll into what the table may hear and what only the DM knows. Unknown lines, such as those from a campaign's own table, stay with the DM. */
export function halves(tile: Tile, hit: Draw) {
  const parts = hit.parts ?? {};
  const aloud: Line[] = [], secret: Line[] = [];
  const plain = hit.text.split('\n').filter(line => { const pair = labelled.exec(line); return line && !(pair && pair[1] in parts); });
  (tile.open ? aloud : secret).push(...plain.map(text => ({ label:'', heading:'', text })));
  for (const [label, text] of Object.entries(parts)) {
    if (label === 'Name') continue;
    // An outline is a list of beats, so each one keeps its heading.
    const heading = plainLabels.has(label) && tile.name !== 'Session Outline' ? '' : label;
    (tile.aloud.includes(label) ? aloud : secret).push({ label, heading, text });
  }
  return { name: parts.Name ?? '', aloud, secret };
}

/** Title and body for a note made from a roll. Everything starts DM-only, so a handout never leaks a twist. */
export function noteFrom(hit: Draw) {
  const lines = hit.text.split('\n').filter(Boolean).map(line => {
    const pair = labelled.exec(line);
    return pair ? '**' + pair[1] + ':** ' + pair[2] : line;
  }).filter(line => !hit.parts?.Name || line !== '**Name:** ' + hit.parts.Name);
  return { title: hit.parts?.Name ?? '', body: ['> [!secret] From Sidekick', lines.map(line => '> ' + line).join('\n>\n')].join('\n') };
}

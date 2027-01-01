// Wayfarer's party inside a fight: whose rolls belong to which row, and the
// creatures players have summoned. Kept free of app state so it can be tested.
import type { Combatant } from './initiative.svelte';

export interface WebSummon {
  id: string;
  name: string;
  /** Acts on its owner's initiative instead of rolling. */
  shares?: boolean;
  init?: number;
  /** The player's total, once they send one. */
  roll?: number;
  hp?: number;
  hpMax?: number;
  temp?: number;
  ac?: number;
  conditions?: string[];
}
export interface WebSheet {
  level?: number; ac?: number; hp?: number; hpMax?: number; initiative?: number; speed?: number; species?: string;
  classes?: { name: string; level: number }[];
  passives?: { perception?: number; investigation?: number; insight?: number };
  temp?: number; conditions?: string[]; exhaustion?: number; concentrating?: boolean;
}
export interface PortraitCrop {x:number;y:number;size:number}
export interface WebMember { characterId: string; portrait?: string; portraitCrop?: PortraitCrop|null; name: string; connected?: boolean; summons?: WebSummon[]; /** The person playing. */ player?: string; sheet?: WebSheet; /** Goes up each time their sheets are saved. */ saved?: number }
export interface SummonLink {
  owner: string;
  key: string;
  /** Takes its owner's initiative and the place right after them. */
  follows?: boolean;
  /** The number came from Gamemaster, so the player's own roll may still replace it. */
  auto?: boolean;
  /** The last player roll and health received, so the DM's own edits are kept. */
  roll?: number;
  seen?: string;
}
type Row = Combatant;

const plain = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const first = (s: string) => plain(s).split(' ')[0];

/** Give party rows their website character: a remembered link, the same name, then a first name only one of each has.
 * A character in `noNote` never takes a note's row by name. */
export function linkParty(rows: Row[], members: WebMember[], remembered: Record<string, string> = {}, noNote: string[] = []) {
  const party = rows.filter((r) => r.side === 'party');
  const taken = new Set(party.map((r) => r.character).filter(Boolean));
  let changed = false;
  const link = (row: Row, member?: WebMember) => {
    if (!member || taken.has(member.characterId) || (row.page && noNote.includes(member.characterId))) return;
    row.character = member.characterId;
    taken.add(member.characterId);
    changed = true;
  };
  const open = () => party.filter((r) => !r.character);
  const free = () => members.filter((m) => !taken.has(m.characterId));
  for (const r of open()) if (r.page) link(r, free().find((m) => m.characterId === remembered[r.page!]));
  for (const pick of [plain, first]) {
    const rowNames = open().map((r) => pick(r.name)), names = free().map((m) => pick(m.name));
    const once = (list: string[], name: string) => !!name && list.filter((x) => x === name).length === 1;
    for (const r of open()) {
      const name = pick(r.name);
      if (once(rowNames, name) && once(names, name)) link(r, free().find((m) => pick(m.name) === name));
    }
  }
  return changed;
}

/** The note each website character belongs to: the one already chosen, or a likely match by name.
 * `linked` once the DM has answered, including with no note. */
export function matchNotes(members: WebMember[], notes: { id: string; title: string }[], remembered: Record<string, string>, noNote: string[] = []) {
  const rows = notes.map((n) => ({ side: 'party', name: n.title, page: n.id })) as Row[];
  linkParty(rows, members, remembered, noNote);
  return Object.fromEntries(members.map((m) => {
    const note = rows.find((r) => r.character === m.characterId)?.page ?? '';
    return [m.characterId, { note, linked: note ? remembered[note] === m.characterId : noNote.includes(m.characterId) }];
  }));
}

/** Only a confirmed match can receive art. A manually chosen picture takes priority. */
export function linkedPortrait(note: {id:string; subtype:string; banner:string}, members:WebMember[], links:Record<string,string>) {
  if (note.subtype !== 'Party member' || !links[note.id]) return;
  if (note.banner && !/^pictures\/wayfarer-[a-f0-9]{64}\.(png|jpeg|webp)$/.test(note.banner)) return;
  return members.find(m => m.characterId === links[note.id])?.portrait;
}

/** A player in the campaign: a party note, or a website character that has none. */
export interface Player { id: string; title: string; character?: string; member?: WebMember }
const GUEST = 'wayfarer:';

/** Every party note, then the website characters without one. */
export function playerList(members: WebMember[], notes: { id: string; title: string }[], remembered: Record<string, string>, noNote: string[]): Player[] {
  const found = matchNotes(members, notes, remembered, noNote);
  return [
    ...notes.map((n) => {
      const character = members.find((m) => found[m.characterId].note === n.id)?.characterId;
      return { id: n.id, title: n.title, ...(character && { character }) };
    }),
    ...members.filter((m) => !found[m.characterId].note).map((m) => ({ id: GUEST + m.characterId, title: m.name, character: m.characterId, member: m })),
  ];
}

/** Saved player ids, with characters that have since been given a note under that note. */
export const currentIds = (ids: string[], remembered: Record<string, string>) =>
  ids.map((id) => (id.startsWith(GUEST) ? Object.keys(remembered).find((note) => remembered[note] === id.slice(GUEST.length)) : undefined) ?? id);

/** The id a fight's row has in the player list. */
export const playerId = (r: Row) => r.page ?? (r.character ? GUEST + r.character : '');

/** A tracker row's numbers, straight from the player's sheet. */
export function sheetRow(m: WebMember) {
  const s = m.sheet ?? {}, max = s.hpMax ?? s.hp ?? 0;
  return { name: m.name, side: 'party' as const, init: null, bonus: s.initiative ?? 0, hp: s.hp ?? max, max, temp: 0, ac: s.ac ?? 10, conditions: [], level: s.level || 1, character: m.characterId };
}

const SHEET = { level: 'level', ac: 'ac', hp: 'hp', hpMax: 'max', temp: 'temp', initiative: 'bonus' } as const;

/** Everything on a player's sheet that the tracker shows as a condition, in the tracker's own words.
 * Undefined when the website sent none of it. */
export function sheetConditions(s: WebSheet, known: string[]) {
  if (!s.conditions && s.exhaustion === undefined && s.concentrating === undefined) return undefined;
  const words = [...s.conditions ?? [], ...(s.exhaustion ? ['Exhaustion'] : []), ...(s.concentrating ? ['Concentrating'] : [])];
  // One the tracker doesn't list still shows, so the DM isn't missing anything.
  return [...new Set(words.filter((w) => plain(w)).map((w) => known.find((k) => plain(k) === plain(w)) ?? w.trim().replace(/^./, (c) => c.toUpperCase())))];
}

/** Bring players up to date with their Wayfarer sheets. Mutates the list and says whether anything changed.
 * Only what the player changed is taken, so the DM's own edits stay. `fresh` takes everything the first time. */
export function followSheets(list: Row[], members: WebMember[], fresh: boolean, names: string[] = []) {
  let changed = false;
  for (const row of list) {
    if (row.side !== 'party' || !row.character) continue;
    const sheet = members.find((m) => m.characterId === row.character)?.sheet;
    if (!sheet) continue;
    const known = row.sheet?.of === row.character ? row.sheet : undefined;
    const seen: NonNullable<Row['sheet']> = { ...known, of: row.character };
    for (const key of Object.keys(SHEET) as (keyof typeof SHEET)[]) {
      const value = sheet[key];
      if (typeof value !== 'number' || known?.[key] === value) continue;
      seen[key] = value;
      if (known || fresh) row[SHEET[key]] = value;
      changed = true;
    }
    if (sheet.exhaustion !== undefined && seen.exhaustion !== sheet.exhaustion) {
      seen.exhaustion = sheet.exhaustion;
      changed = true;
    }
    const now = sheetConditions(sheet, names), before = known?.conditions ?? [];
    if (now && (!known?.conditions || now.join() !== before.join())) {
      seen.conditions = now;
      if (known || fresh) {
        const ended = before.filter((c) => !now.includes(c));
        for (const c of ended) if (row.timers) delete row.timers[c];
        row.conditions = [...row.conditions.filter((c) => !ended.includes(c)), ...now.filter((c) => !before.includes(c) && !row.conditions.includes(c))];
      }
      changed = true;
    }
    if (changed || !known) row.sheet = seen;
  }
  return changed;
}

/** What a new player note starts with, in the party note's own fields. */
export function noteFields(m: WebMember) {
  const s = m.sheet ?? {};
  const fields = {
    player: m.player, ancestry: s.species, class: s.classes?.map((c) => c.name + (s.classes!.length > 1 && c.level ? ' ' + c.level : '')).join(' / '),
    level: s.level, ac: s.ac, hp: s.hp ?? s.hpMax, hp_max: s.hpMax, init: s.initiative, speed: s.speed,
    pp: s.passives?.perception, pins: s.passives?.insight, pinv: s.passives?.investigation,
  };
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined && v !== null && v !== ''));
}

/** A party note's fields with the numbers a card shows taken from the player's sheet, where it has them. The note itself is not changed. */
export function cardProps(props: Record<string, unknown>, m?: WebMember) {
  if (!m) return props;
  const { hp, hp_max, ac, init, pp } = noteFields(m);
  const sheet = Object.fromEntries(Object.entries({ hp, hp_max, ac, init, pp }).filter(([, v]) => v !== undefined));
  return { ...props, ...sheet };
}

/** Rows that share an initiative sit right after their owner, with the owner's number. */
export function followOwners(list: Row[]) {
  const owners = new Set(list.filter((r) => r.side === 'party' && r.character).map((r) => r.character));
  const follows = (r: Row) => !!r.summon?.follows && owners.has(r.summon.owner);
  const followers = list.filter(follows);
  if (!followers.length) return list;
  return list.filter((r) => !follows(r)).flatMap((r) => {
    if (r.side !== 'party' || !r.character) return [r];
    const own = followers.filter((f) => f.summon!.owner === r.character);
    for (const f of own) f.init = r.init;
    return [r, ...own];
  });
}

export const summonKey = (s: { owner: string; key: string }) => s.owner + ' ' + s.key;

/** Bring each player's summons up to date. Mutates the list and says whether anything changed. */
export function mergeSummons(list: Row[], members: WebMember[], opts: { uid: () => string; conditions: string[]; removed: string[]; rolls: boolean }) {
  let changed = false;
  for (const m of members) {
    const owner = list.find((r) => r.side === 'party' && r.character === m.characterId);
    if (!owner || !m.summons) continue;
    const here = new Set(m.summons.map((s) => s.id));
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].summon?.owner === m.characterId && !here.has(list[i].summon!.key)) {
        list.splice(i, 1);
        changed = true;
      }
    }
    for (const s of m.summons) {
      const link = { owner: m.characterId, key: s.id };
      let row = list.find((r) => r.summon?.owner === link.owner && r.summon.key === link.key);
      if (!row) {
        if (opts.removed.includes(summonKey(link))) continue;
        const taken = list.some((r) => r.name === s.name);
        list.push({
          id: opts.uid(), name: taken ? `${s.name} (${owner.name})` : s.name, side: 'ally',
          init: s.shares ? owner.init : null, bonus: s.init ?? 0, hp: 0, max: 0, temp: 0, ac: 10, conditions: [],
          summon: { ...link, ...(s.shares && { follows: true }) },
        });
        row = list.at(-1)!;
        changed = true;
      }
      const summon = row.summon!;
      // Health and conditions follow the player's sheet, but only when the sheet changes.
      const conditions = (s.conditions ?? []).flatMap((c) => opts.conditions.find((k) => plain(k) === plain(c)) ?? []);
      const seen = JSON.stringify([s.hp, s.hpMax, s.temp, s.ac, conditions]);
      if (seen !== summon.seen) {
        const max = s.hpMax ?? s.hp ?? row.max;
        Object.assign(row, { max, hp: s.hp ?? max, temp: s.temp ?? 0, ac: s.ac ?? row.ac, conditions });
        summon.seen = seen;
        changed = true;
      }
      if (opts.rolls && s.roll !== undefined && s.roll !== summon.roll) {
        summon.roll = s.roll;
        if (!summon.follows && (row.init == null || summon.auto)) {
          row.init = s.roll;
          delete row.order;
          delete summon.auto;
        }
        changed = true;
      }
    }
  }
  return changed;
}

// Several fights at once, such as a split party. Kept free of app state so it can be tested.
import type { Combat, Combatant } from './initiative.svelte';
import { playerId } from './webParty.ts';

export interface Fights { combat: Combat; others: Combat[] }

/** Read the single turn-order snapshot, falling back to older split-party campaigns. */
export function readFights(saved: Combat & {otherFights?:Combat[]}, legacy?:Combat[]):Fights {
  const {otherFights = legacy,...combat} = saved;
  const others = Array.isArray(otherFights) ? otherFights.filter(f=>f?.id && Array.isArray(f.list)) : [];
  return {combat, others};
}

/** Take a fresh copy every time. Playing a restored fight must never alter its save. */
export function resumeFights(saved:Fights):Fights {
  const {combat,others} = structuredClone(saved);
  for (const fight of [combat,...others]) if (fight.started) fight.paused = true;
  return {combat,others};
}

type Match = (c: Combatant) => boolean;

/** Take rows out without ending anyone's turn. When it was theirs, the next in line is up. */
export function takeOut(fight: Combat, leaving: Match): Combatant[] {
  const gone = fight.list.filter(leaving);
  if (!gone.length) return gone;
  const current = fight.started ? fight.list[fight.turn]?.id : undefined;
  const before = fight.list.slice(0, fight.turn).filter(leaving).length;
  fight.list = fight.list.filter((c) => !leaving(c));
  if (!current) { fight.turn = 0; return gone; }
  const at = fight.list.findIndex((c) => c.id === current);
  if (at >= 0) fight.turn = at;
  else if (fight.turn - before < fight.list.length) fight.turn -= before;
  else {
    // The last in the order left on their turn, so the round is over.
    fight.turn = 0;
    if (fight.list.length) fight.round++;
  }
  return gone;
}

/** Whether a row belongs to this player: theirs, or a creature they summoned. */
export const belongsTo = (row: Combatant): Match => (c) =>
  c.id === row.id || !!row.character && row.side === 'party' && c.summon?.owner === row.character;

/** Move a player and their summons to another fight. Damage and conditions go along, the initiative doesn't. */
export function moveRow(from: Combat, to: Combat, id: string): boolean {
  const row = from.list.find((c) => c.id === id);
  if (!row) return false;
  const moving = takeOut(from, belongsTo(row));
  for (const c of moving) { c.init = null; delete c.order; }
  to.list.push(...moving);
  return true;
}

/** Everyone in `from` joins `into`, keeping their totals. The turn stays where it is, or comes along when `into` hasn't begun. */
export function joinFights(into: Combat, from: Combat) {
  const names = new Set(into.list.map((c) => c.name));
  for (const c of from.list) {
    if (names.has(c.name)) {
      const base = c.name.replace(/ \d+$/, '');
      let n = 2;
      while (names.has(base + ' ' + n)) n++;
      c.name = base + ' ' + n;
    }
    names.add(c.name);
    delete c.order;
  }
  const leads = !into.started && from.started ? from.list[from.turn]?.id : undefined;
  into.list.push(...from.list);
  if (from.removed?.length) into.removed = [...new Set([...into.removed ?? [], ...from.removed])];
  if (leads) {
    into.started = true;
    into.paused = from.paused;
    into.round = from.round;
    into.turn = into.list.findIndex((c) => c.id === leads);
  }
}

/** Renumber automatic labels in opening order, including older Fight N saves. */
export function renumberCombats(fights:Combat[]){
  const automatic=(f:Combat)=>!f.customName&&(!f.name||/^(Fight|Combat) [1-9]\d*$/.test(f.name));
  const taken=fights.filter(f=>!automatic(f)).map(f=>f.name);
  for(const f of fights.filter(automatic)){
    f.name=fightName(taken);
    taken.push(f.name);
  }
}

/** What to call a fight nobody has named. */
export function fightName(taken: (string | undefined)[], wanted = ''): string {
  const used = new Set(taken.map((n) => n?.toLowerCase()));
  const base = wanted.trim();
  if (base && !used.has(base.toLowerCase())) return base;
  let n = base ? 2 : 1;
  const name = () => (base || 'Combat') + ' ' + n;
  while (used.has(name().toLowerCase())) n++;
  return name();
}

/** The fight players see on Wayfarer: the one on screen, or another still running. */
export const shownToPlayers = (current: Combat, others: Combat[]): Combat | undefined =>
  current.started ? current : others.find((f) => f.started);

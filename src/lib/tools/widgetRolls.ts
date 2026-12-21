import type { Source } from './rollTables';

export const tiles = [
  ['NPC','user-round'], ['Tavern','beer'], ['Shop','store'], ['Town','castle'],
  ['Street','signpost'], ['Temple','church'], ['Dungeon','skull'], ['Wilds','trees'],
  ['Group','users'], ['Ship','ship'], ['Book','book-open'], ['Land','mountain'],
  ['Encounter','swords'], ['Loot','coins'], ['Rumour','message-square'], ['Quest','flag']
] as const;

export function lookup(catalog: Source[], name: string, folder?: string) {
  const matches = catalog.filter(s => s.name.toLowerCase() === name.toLowerCase() &&
    (!folder || s.folder.toLowerCase() === folder.toLowerCase()));
  const world = matches.filter(s => s.pageId);
  if ((world.length || matches.length) > 1) throw new Error('Multiple tables named ' + name + '. Choose one in Tables.');
  return world[0] ?? matches[0];
}

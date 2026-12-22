import type { Source } from './rollTables.ts';
import { builtIn, tiles, type Tile } from './widgetRolls.ts';

/** The DM's own arrangement of Sidekick (setting `sidekickLayoutV1`). It travels with the campaign. */
export const layoutKey = 'sidekickLayoutV1';
export interface Placed { id: string; label?: string; icon?: string }
export interface Layout {
  tiles: Placed[];
  columns: 3 | 4 | 5;
  open: 'last' | 'roll' | 'screen';
  wide: boolean;
  /** DM Screen entries left out, by title. */
  screenOff: string[];
}
export const tableIcons = ['list-ordered','dices','scroll-text','star','sparkles','user-round','users','crown','paw-print','skull','swords','shield','coins','gem','flask-conical','sprout','leaf','trees','mountain','waves','tent','castle','store','beer','map-pin','ship','flag','flame','moon','music'];

const own = 'table:';
export const builtInId = (name: string) => 'gen:' + name;
export const tableId = (source: Source) => own + source.key;

export function defaultLayout(): Layout {
  return { tiles: tiles.filter(t => !t.extra).map(t => ({ id: builtInId(t.name) })), columns: 4, open: 'last', wide: false, screenOff: [] };
}
const text = (v: unknown) => typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : undefined;
export function readLayout(saved: unknown): Layout {
  const base = defaultLayout();
  if (!saved || typeof saved !== 'object') return base;
  const s = saved as Record<string, unknown>;
  const seen = new Set<string>();
  const list = Array.isArray(s.tiles) ? s.tiles.flatMap((t): Placed[] => {
    const id = (t as Placed | null)?.id;
    if (typeof id !== 'string' || !/^(gen|table):./.test(id) || seen.has(id)) return [];
    seen.add(id);
    const label = text((t as Placed).label), icon = text((t as Placed).icon);
    return [{ id, ...(label ? { label } : {}), ...(icon ? { icon } : {}) }];
  }) : base.tiles;
  return {
    tiles: list,
    columns: s.columns === 3 || s.columns === 5 ? s.columns : 4,
    open: s.open === 'roll' || s.open === 'screen' ? s.open : 'last',
    wide: s.wide === true,
    screenOff: Array.isArray(s.screenOff) ? s.screenOff.filter((x): x is string => typeof x === 'string') : [],
  };
}

export interface Button { id: string; label: string; icon: string; tile?: Tile; key?: string }
/** The button for an entry, or nothing when its table is gone. The entry stays saved in case the table returns. */
export function button(p: Placed, catalog: Source[]): Button | undefined {
  if (p.id.startsWith(own)) {
    const key = p.id.slice(own.length), source = catalog.find(s => s.key === key);
    return source && { id: p.id, key, label: p.label ?? source.name, icon: p.icon ?? 'list-ordered' };
  }
  const tile = builtIn(p.id.slice(4));
  return tile && { id: p.id, tile, label: p.label ?? tile.label ?? tile.name, icon: p.icon ?? tile.icon };
}
export function buttons(layout: Layout, catalog: Source[]): Button[] {
  return layout.tiles.flatMap(p => button(p, catalog) ?? []);
}
/** Put one entry where another one is, sliding the rest along. */
export function moveTile(list: Placed[], id: string, onto: string): Placed[] {
  const from = list.findIndex(t => t.id === id), to = list.findIndex(t => t.id === onto);
  if (from < 0 || to < 0 || from === to) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

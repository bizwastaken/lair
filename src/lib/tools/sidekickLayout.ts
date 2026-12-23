import type { Source } from './rollTables.ts';
import { builtIn, lookup, tiles, type Tile } from './widgetRolls.ts';

/** The DM's own arrangement of Sidekick (setting `sidekickLayoutV1`). It travels with the campaign. */
export const layoutKey = 'sidekickLayoutV1';
export interface Placed {
  id: string; label?: string; icon?: string;
  /** Key of another table to roll on instead of the button's own. */
  table?: string;
}
/** Icons a button can have. Each is a name in Icon.svelte. */
export const buttonIcons = [
  'user-round','users','crown','skull','ghost','paw-print','rabbit','bone','swords','sword','shield','target','crosshair','hammer','anvil',
  'castle','house','store','beer','bed','utensils','church','landmark','pyramid','tent','door-open','key-round','lock','brick-wall','signpost',
  'map-pin','map','compass','route','footprints','globe','mountain','trees','tree-palm','leaf','sprout','waves','ship','sailboat','anchor',
  'sun','moon-star','cloud-sun','cloud-rain','cloud-lightning','cloud-fog','snowflake','wind','flame','flame-kindling',
  'coins','gem','piggy-bank','box','flask-conical','lamp','book-open','scroll-text','feather','file-text','image','calendar-days','hourglass',
  'message-square','message-circle-question','search','eye','puzzle','shuffle','dices','spade','music','heart','flag','star','sparkles','wand-sparkles','triangle-alert',
];
export interface Layout {
  tiles: Placed[];
  columns: 3 | 4 | 5;
  open: 'last' | 'roll' | 'screen';
  wide: boolean;
  /** Where a button's icon sits, or whether it shows at all. */
  icons: 'above' | 'beside' | 'off';
  /** DM Screen entries left out, by title. */
  screenOff: string[];
}

const own = 'table:';
export const builtInId = (name: string) => 'gen:' + name;
export const tableId = (source: Source) => own + source.key;

export function defaultLayout(): Layout {
  return { tiles: tiles.filter(t => !t.extra).map(t => ({ id: builtInId(t.name) })), columns: 4, open: 'last', wide: false, icons: 'above', screenOff: [] };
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
    const { icon, table } = t as Placed, label = text((t as Placed).label);
    return [{ id, ...(label ? { label } : {}), ...(typeof icon === 'string' && buttonIcons.includes(icon) ? { icon } : {}), ...(typeof table === 'string' && table ? { table } : {}) }];
  }) : base.tiles;
  return {
    tiles: list,
    columns: s.columns === 3 || s.columns === 5 ? s.columns : 4,
    open: s.open === 'roll' || s.open === 'screen' ? s.open : 'last',
    wide: s.wide === true,
    icons: s.icons === 'beside' || s.icons === 'off' ? s.icons : 'above',
    screenOff: Array.isArray(s.screenOff) ? s.screenOff.filter((x): x is string => typeof x === 'string') : [],
  };
}

export interface Button { id: string; label: string; icon: string; tile?: Tile; key?: string }
/** The button for an entry, or nothing when its table is gone. The entry stays saved in case the table returns. */
export function button(p: Placed, catalog: Source[]): Button | undefined {
  // A swapped table that has since been deleted gives way to the button's own.
  const swapped = p.table && catalog.some(s => s.key === p.table) ? p.table : undefined;
  if (p.id.startsWith(own)) {
    const key = p.id.slice(own.length), source = catalog.find(s => s.key === key);
    return source && { id: p.id, key: swapped ?? key, label: p.label ?? source.name, icon: p.icon ?? 'dices' };
  }
  const tile = builtIn(p.id.slice(4));
  return tile && { id: p.id, tile, ...(swapped ? { key: swapped } : {}), label: p.label ?? tile.label ?? tile.name, icon: p.icon ?? tile.icon };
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
/** The table a button rolls on. */
export function tableFor(b: Button, catalog: Source[]): Source {
  const source = b.key ? catalog.find(s => s.key === b.key) : lookup(catalog, b.tile!.name);
  if (!source) throw new Error('The table for ' + b.label + ' is missing.');
  return source;
}

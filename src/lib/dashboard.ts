// Home dashboard layout: widgets on a 12-column snapping grid, saved per world
// in the `dashboard` setting.

export type WidgetKind = 'banner' | 'party' | 'recent' | 'path' | 'timer' | 'travel' | 'rest' | 'weather' | 'pinned' | 'calendar' | 'initiative' | 'sound' | 'rules' | 'dice' | 'sidekick' | 'vtt';

export interface Widget {
  id: string;
  kind: WidgetKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

// Saved under this setting; v2 started with the dashboard redesign (Dec 2026).
export const LAYOUT_KEY = 'dashboard2';
/** v3: free board. x, y, w, h are pixels on the board instead of grid cells. */
export const BOARD_V3 = 'dashboard3';
/** v4: the table layout with the session tools (Dec 2026). */
export const BOARD_KEY = 'dashboard4';
export const SNAP = 10;
const CELL_W = 102;
const CELL_H = ROW_PX();
function ROW_PX() {
  return 70;
}

/** Grid cells (v2 layouts) to board pixels. */
export function toBoard(items: Widget[]): Widget[] {
  return items.map((w) => ({ ...w, x: w.x * CELL_W, y: w.y * CELL_H, w: w.w * CELL_W - 14, h: w.h * CELL_H - 14 }));
}

/**
 * The table: the map spot and initiative side by side, the party under them, then music, rules and dice. Calendar and the travel tools sit to
 * the right, a pan away. Generous gaps so nothing feels crammed.
 */
export function defaultBoard(): Widget[] {
  const w = (kind: WidgetKind, x: number, y: number, ww: number, hh: number): Widget => ({ id: wid(kind), kind, x, y, w: ww, h: hh });
  return [
    w('vtt', 0, 0, 880, 560),
    w('initiative', 930, 0, 570, 560),
    w('party', 0, 610, 1500, 310),
    w('sound', 0, 970, 480, 480),
    w('rules', 510, 970, 480, 480),
    w('dice', 1020, 970, 480, 300),
    w('timer', 1020, 1300, 480, 150),
    w('calendar', 1580, 0, 440, 620),
    w('weather', 1580, 670, 440, 190),
    w('rest', 1580, 890, 440, 190),
    w('travel', 1580, 1110, 440, 300),
    w('recent', 2100, 0, 620, 420),
    w('pinned', 2100, 470, 620, 300),
    w('sidekick', 2100, 820, 620, 450),
  ];
}

export const COLS = 12;
export const ROW = 56; // px per grid row
export const GAP = 14;

export const CATALOG: Record<WidgetKind, { name: string; icon: string; w: number; h: number; minW: number; minH: number }> = {
  banner: { name: 'Banner', icon: 'image', w: 12, h: 4, minW: 4, minH: 2 },
  party: { name: 'Party', icon: 'user-round', w: 12, h: 7, minW: 4, minH: 4 },
  recent: { name: 'Recently touched', icon: 'hourglass', w: 8, h: 6, minW: 3, minH: 3 },
  path: { name: "Worldbuilder's Path", icon: 'feather', w: 4, h: 6, minW: 3, minH: 4 },
  pinned: { name: 'Pinned pages', icon: 'pin', w: 4, h: 4, minW: 2, minH: 2 },
  timer: { name: 'Timer', icon: 'hourglass', w: 4, h: 4, minW: 3, minH: 3 },
  travel: { name: 'Travel pace', icon: 'map', w: 4, h: 3, minW: 3, minH: 3 },
  rest: { name: 'Long rest', icon: 'sparkles', w: 4, h: 3, minW: 3, minH: 2 },
  weather: { name: 'Weather', icon: 'sparkles', w: 4, h: 3, minW: 3, minH: 2 },
  calendar: { name: 'Calendar', icon: 'calendar-days', w: 4, h: 9, minW: 3, minH: 6 },
  initiative: { name: 'Initiative', icon: 'swords', w: 6, h: 8, minW: 4, minH: 4 },
  sound: { name: 'Soundbar', icon: 'music', w: 5, h: 7, minW: 3, minH: 4 },
  rules: { name: 'Rules glossary', icon: 'book-marked', w: 5, h: 7, minW: 3, minH: 3 },
  sidekick: { name: 'DM Sidekick', icon: 'list-ordered', w: 5, h: 6, minW: 3, minH: 3 },
  dice: { name: 'Dice', icon: 'dices', w: 4, h: 5, minW: 3, minH: 3 },
  vtt: { name: 'Map and VTT', icon: 'map', w: 8, h: 8, minW: 4, minH: 4 },
};

let n = 0;
export const wid = (kind: WidgetKind) => `${kind}-${Date.now().toString(36)}-${n++}`;

export function defaultLayout(): Widget[] {
  const w = (kind: WidgetKind, x: number, y: number, ww?: number, hh?: number): Widget => ({
    id: wid(kind), kind, x, y, w: ww ?? CATALOG[kind].w, h: hh ?? CATALOG[kind].h,
  });
  // Laid out like the owner's Obsidian Campaign Dashboard: banner, party,
  // then the calendar beside weather, long rest, travel and a timer.
  return [
    w('banner', 0, 0, 12, 5),
    w('party', 0, 5, 12, 8),
    w('calendar', 0, 13, 6, 8),
    w('weather', 6, 13, 3, 3),
    w('rest', 9, 13, 3, 3),
    w('travel', 6, 16, 3, 5),
    w('timer', 9, 16, 3, 5),
    w('recent', 0, 21, 8, 5),
    w('pinned', 8, 21, 4, 5),
  ];
}

const overlaps = (a: Widget, b: Widget) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Settle widgets upward like gravity, keeping columns. The widget being moved
 * (`pinnedId`) keeps its spot and others flow around it.
 */
export function compact(items: Widget[], pinnedId?: string): Widget[] {
  const pinned = items.find((i) => i.id === pinnedId);
  const rest = items.filter((i) => i.id !== pinnedId).sort((a, b) => a.y - b.y || a.x - b.x);
  const placed: Widget[] = pinned ? [{ ...pinned }] : [];
  for (const item of rest) {
    const it = { ...item, x: Math.max(0, Math.min(item.x, COLS - item.w)) };
    it.y = 0;
    while (placed.some((p) => overlaps(p, it))) it.y++;
    placed.push(it);
  }
  return placed.sort((a, b) => a.y - b.y || a.x - b.x);
}

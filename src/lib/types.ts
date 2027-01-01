// Shared data shapes. These mirror the Rust structs in src-tauri/src/db.rs.

export type FieldKind = 'text' | 'longtext' | 'number' | 'checkbox' | 'select' | 'link' | 'links' | 'list' | 'date' | 'gamedate';

export interface Field {
  key: string;
  label: string;
  kind: FieldKind;
  options?: string[];
  /** For link/links: only suggest pages of this type. */
  ref?: string;
  /** Only shown on pages with one of these subtypes (or when it has a value). */
  subtypes?: string[];
  /** The DM added it to this note by hand. */
  own?: boolean;
}

export interface PageType {
  id: string;
  name: string;
  plural: string;
  icon: string;
  color: string;
  subtypes: string[];
  fields: Field[];
  body_template: string;
  sort: number;
}

export interface PageSummary {
  id: string;
  type_id: string;
  title: string;
  subtype: string;
  parent_id: string | null;
  icon: string;
  banner: string;
  summary: string;
  pinned: boolean;
  updated: number;
  /** In-world date (fc-date) and end date (fc-end) as YYYY-MM-DD, '' when unset. */
  date?: string;
  end?: string;
  /** Original vault-relative filename, available on imported page summaries. */
  obsidian_path?: string;
  handout?: boolean;
  stat_only?: boolean;
  /** Matching property keys on backlink results. */
  via?: string[];
}

export interface Page extends PageSummary {
  props: Record<string, unknown>;
  body: string;
  created: number;
}

export type Attitude = 'ally' | 'friendly' | 'neutral' | 'rival' | 'hostile' | 'family';

export interface Relation {
  id: string;
  a: string;
  b: string;
  label: string;
  attitude: Attitude | string;
  note: string;
}

export interface SearchHit {
  id: string;
  title: string;
  type_id: string;
  snippet: string;
}

export interface Graph {
  nodes: PageSummary[];
  edges: [string, string][];
}

export interface Settings {
  styleV1?: import('./styleSettings').VaultStyle;
  onboarded?: boolean;
  name?: string;
  /** A campaign, a mini adventure or a one-shot (src/lib/books.ts). Missing in older worlds, which are campaigns. */
  kind?: string;
  /** The book's own cover picture and leather. */
  cover?: string;
  leather?: string;
  backdrop?: string; // data URL or empty for the built-in backdrop
  showSecrets?: boolean;
  palette?: string; // id in src/lib/palettes.ts
  corners?: 'square' | 'soft' | 'round';
  pageStyle?: 'night' | 'parchment' | 'codex' | 'wayfarer' | 'dark';
  [key: string]: unknown;
}

// ----- boards (JSON Canvas, Obsidian's format) -----

export type CanvasColor = '' | '1' | '2' | '3' | '4' | '5' | '6' | string;

export interface CanvasNode {
  id: string;
  type: 'text' | 'file' | 'group' | 'link';
  x: number;
  y: number;
  width: number;
  height: number;
  color?: CanvasColor;
  /** text: Markdown. */
  text?: string;
  /** file: a page title, or an image (assets/… path, data: URL or web URL). */
  file?: string;
  /** group: label. */
  label?: string;
  /** link: web address. */
  url?: string;
}

export interface CanvasEdge {
  id: string;
  fromNode: string;
  toNode: string;
  fromSide?: 'top' | 'right' | 'bottom' | 'left';
  toSide?: 'top' | 'right' | 'bottom' | 'left';
  fromEnd?: 'none' | 'arrow';
  toEnd?: 'none' | 'arrow';
  color?: CanvasColor;
  label?: string;
}

export interface BoardData {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  view?: { x: number; y: number; zoom: number };
}

export interface Board {
  id: string;
  name: string;
  data: BoardData;
  updated: number;
}

export interface BoardSummary {
  id: string;
  name: string;
  updated: number;
  nodes: number;
}

/** A pin on a map. x and y are fractions of the image (0..1). */
export interface MapPin {
  layer?:string;
  nameMode?:'always'|'hover';
  shape?:import('./maps/cartography').MapLook['marker'];
  pageId?: string;
  symbol?: string;
  id: string;
  x: number;
  y: number;
  /** Page the pin points at, by title. */
  title?: string;
  /** Another map this pin opens (nested maps). */
  map?: string;
  /** Battlemaps of this place, opened in the VTT. */
  battles?: string[];
  /** Text shown when there's no page. */
  label?: string;
  color?: string;
  /** Only the DM sees it. Left off the players' map. */
  secret?: boolean;
  /** Players see a question mark where it is, without its name. */
  rumour?: boolean;
  range?:import('./maps/cartography').Range;
}

export interface WorldMap {
  id: string;
  name: string;
  image: string;
  data: {
    category?:string;
    caption?:string;
    look?:Partial<import('./maps/cartography').MapLook>;
    noteId?:string;
    hiddenLayers?:string[];
    pins: MapPin[]; routes?: import('./maps/routes').MapRoute[]; scale?: import('./maps/routes').MapScale; view?: import('./maps/atlas').Camera; territories?:import('./maps/atlas').Territory[]; hideBorders?:boolean; hideNames?:boolean;
    overlay?:import('./maps/overlays').Overlay;
    grid?:import('./maps/cartography').MapGridStyle;
    /** Rings around the party for one, two and three days' travel. */
    reach?:boolean;
    /** Land the players haven't seen yet. */
    mist?:import('./maps/mist').Mist;
    /** The journey the party is on, a day at a time. */
    journey?:import('./maps/journey').Journey;
    /** Where the party has been on this map, oldest first. A break starts a new line. */
    trail?:{x:number;y:number;break?:true}[]; hideTrail?:boolean; recordMoves?:boolean;
    light?:'dusk'|'night';
    /** Text written straight on the map. */
    words?:import('./maps/cartography').MapText[] };
  updated: number;
}

export interface BattleMap {id:string; name:string; image:string}

export interface MapSummary {
  category?:string;
  caption?:string;
  id: string;
  name: string;
  image: string;
  updated: number;
  pins: number;
}

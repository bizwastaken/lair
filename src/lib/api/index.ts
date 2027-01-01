// The one door between the interface and storage.
// Inside the desktop app this talks to the Rust core (SQLite). In a plain
// browser (npm run dev) it falls back to localStorage, so the UI can be
// developed and previewed without building Rust.

import type { BattleMap, Board, BoardSummary, Graph, MapSummary, WorldMap, Page, PageSummary, PageType, Relation, SearchHit, Settings } from '../types';
import type { Book, CampaignAction } from '../books';
import type { WebMember } from '../tools/webParty';
import type { WebItem } from '../tools/partyBags';
import { tauriApi } from './tauri';
import { localApi } from './local';

export type FactRow=[id:string,key:string,value:unknown];
export interface NoteVersion {seq:number;page:string;title:string;stamp:number;deleted:boolean}

export interface DeviceConfig {
  last: string | null;
  recent: string[];
  library: string | null;
  /** Extra folders of songs for the Soundbar. */
  music: string[];
}

export interface LibraryFile {
  path: string;
  rel: string;
  kind: 'image' | 'audio' | 'text';
  /** 'music' for a folder chosen in the Soundbar, 'added' for songs kept with the world. */
  from?: 'music' | 'added';
  /** URL the webview can load. */
  url: string;
}

export interface ImportReport {
  /** True when the vault's Calendarium calendar became the world calendar. */
  calendar: boolean;
  imported: number;
  updated: number;
  skipped: number;
  /** A compendium is available in shared assets. */
  compendium?: boolean;
  /** Shared library folder set from the vault's Vault Assets. */
  library?: string | null;
  images: number;
  boards: number;
  by_type: Record<string, number>;
}

export interface ModuleFiles {folder:string;manifest:string;code:string;hash:string}

export interface LairApi {
  backend: 'sqlite' | 'browser';
  githubReleases(): Promise<unknown>;
  /** How GitHub says commit `to` relates to `from`: ahead, behind, identical, diverged, or unknown. */
  compareBuilds(from: string, to: string): Promise<string>;
  /** Replace this copy with the download under `tag` and restart. Windows app only. */
  installUpdate(tag: string): Promise<void>;
  openReleases(): Promise<void>;
  /** The Wayfarer website, or its approval page for a pairing code. */
  openWayfarer(code?: string): Promise<void>;
  /** Per-device settings: last and recent world folders, shared library. */
  readHomebrew(): Promise<{revision:number;body:string;store:string;sources:Record<string,unknown>[]}>;
  saveHomebrew(store:string,revision:number,body:string): Promise<void>;
  deviceConfig(): Promise<DeviceConfig>;
  /** Open or create the world in a folder; returns its settings. */
  openWorld(folder: string, create?: boolean): Promise<Settings>;
  closeWorld(): Promise<void>;
  /** Every known world on this device, read without opening it. */
  shelf(): Promise<Book[]>;
  changeCampaign(folder:string,action:CampaignAction,name:string):Promise<string>;
  /** Take a world off this device's shelf. Its files stay where they are. */
  forgetWorld(folder: string): Promise<DeviceConfig>;
  /** Ask the user for a folder. Null if cancelled or unsupported. */
  pickFolder(title: string): Promise<string | null>;
  setLibrary(path: string | null): Promise<DeviceConfig>;
  /** Folders of songs to play from where they are, besides the shared library. */
  setMusicFolders(paths: string[]): Promise<DeviceConfig>;
  listLibrary(): Promise<LibraryFile[]>;
  /** Copy a song into the world, in a folder named after its mood. */
  addSong(folder: string, file: File): Promise<void>;
  /** Copy a moving map into the world with a still picture of it. Returns what the map keeps as its image. */
  addMapFile(file: File, still: Blob): Promise<string>;
  /** The still picture kept beside a moving map, as something app.asset can load. */
  mapStill(image: string): string;
  /** Delete the world's copy of an added song. */
  removeSong(rel: string): Promise<void>;
  /** One-time import of an Obsidian vault folder into the open world. */
  importObsidian(vault: string): Promise<ImportReport>;
  /** The connection itself stays in the desktop app; calls only say what to do. */
  wayfarer(action:'saved'|'start'|'poll'|'campaigns'|'publish'|'disconnect'|'party'|'ask'|'rolls'|'commit'|'cancel'|'inventory'|'change'|'portrait', params?: Record<string,unknown>): Promise<{
    userCode?:string; deviceSecret?:string; pending?:boolean; expired?:boolean; connected?:boolean; campaign?:string; campaigns?:{id:string;name:string;role:string;capabilities?:{editInventory?:boolean}}[]; ok?:boolean;
    picture?:string; data?:string; revision?:string; unchanged?:boolean; party?:WebMember[]; id?:string; characters?:string[]; values?:Record<string,number>; closed?:boolean;
    items?:WebItem[]; coins?:Record<string,unknown>; saved?:number
  }>;
  exportMarkdown(name: string, text: string): Promise<boolean>;
  /** Point every link to one title at another, in notes, on boards and on maps. Ids in `skip` are left alone. Returns the notes changed. */
  renameLinks(from: string, to: string, skip: string[]): Promise<string[]>;
  /** Keep a picture pasted into a note with the world. Returns the path to show it by. */
  addPicture(name: string, picture: Blob): Promise<string>;
  /** URL for an image stored as a path relative to the world folder. */
  assetUrl(worldPath: string, rel: string): string;
  /** Community modules in <world>/modules. Only their files: running them is src/lib/modules. */
  listModules(): Promise<ModuleFiles[]>;
  saveModule(id: string, manifest: string, code: string): Promise<void>;
  deleteModule(id: string): Promise<void>;
  getSettings(): Promise<Settings>;
  setSetting(key: string, value: unknown): Promise<void>;
  listTypes(): Promise<PageType[]>;
  saveType(t: PageType): Promise<PageType>;
  deleteType(id: string): Promise<void>;
  /** File notes under another type and change nothing else. Returns the ones that moved. */
  moveNotes(ids: string[], typeId: string): Promise<string[]>;
  listPages(): Promise<PageSummary[]>;
  threadSources(): Promise<[id:string,status:string,body:string,known:boolean,giver:string][]>;
  /** Role, place, faction and the like for every note, one row per property (lower-case key). */
  noteFacts(): Promise<FactRow[]>;
  noteVersions():Promise<NoteVersion[]>;
  noteVersion(seq:number):Promise<Page>;
  getPage(id: string): Promise<Page | null>;
  savePage(p: Partial<Page> & { type_id: string; title: string }): Promise<Page>;
  deletePage(id: string): Promise<void>;
  backlinks(id: string): Promise<PageSummary[]>;
  search(q: string, limit?: number): Promise<SearchHit[]>;
  graph(): Promise<Graph>;
  listRelations(page?: string): Promise<Relation[]>;
  saveRelation(r: Partial<Relation> & { a: string; b: string }): Promise<Relation>;
  deleteRelation(id: string): Promise<void>;
  listBoards(): Promise<BoardSummary[]>;
  getBoard(id: string): Promise<Board | null>;
  saveBoard(b: Partial<Board> & { name: string }): Promise<Board>;
  deleteBoard(id: string): Promise<void>;
  mapPins(): Promise<{id:string;name:string;noteId?:string|null;pins:import('../types').MapPin[]}[]>;
  /** Toggle full screen for the player window on the second display. False when the web page should do it. */
  tvFullscreen(title: string): Promise<boolean>;
  /** Run `save` when the app is being closed. The desktop window stays open until it is done. */
  onClosing(save: () => Promise<void>): Promise<void>;
  /** Remove the desktop window of a pop-out that was closed from the app. */
  closePane(title: string): Promise<void>;
  /** Draw every window but the player screen at this scale. False where the browser's own zoom is used instead. */
  setZoom(scale: number): Promise<boolean>;
  listBattlemaps(): Promise<BattleMap[]>;
  saveBattlemap(map: BattleMap): Promise<BattleMap>;
  deleteBattlemap(id:string): Promise<void>;
  /** Worldbuilding catalogue with category and caption, excluding battle maps. */
  listMaps(): Promise<MapSummary[]>;
  getMap(id: string): Promise<WorldMap | null>;
  saveMap(m: Partial<WorldMap> & { name: string }): Promise<WorldMap>;
  /** Save everything but the picture, which can be far larger than the rest. The map must exist. */
  saveMapData(m: Pick<WorldMap, 'id' | 'name' | 'data'>): Promise<void>;
  deleteMap(id: string): Promise<void>;
}

const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export const api: LairApi = inTauri ? tauriApi : localApi;

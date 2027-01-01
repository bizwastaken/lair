import { invoke, convertFileSrc } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-dialog';
import { TV_TITLE } from '../screenFit';
import type { LairApi, LibraryFile } from './index';
import type { Board, Page, PageType, Relation, WorldMap } from '../types';

/**
 * Map pictures already read from this world. A picture can be several megabytes, so a list names the
 * ones it has, and Rust sends those back as a mark instead. Keep `mark` in step with db.rs.
 */
class Pictures {
  private held = new Map<string, { mark: string; image: string }>();
  clear() { this.held.clear(); }
  known() { return Object.fromEntries([...this.held].map(([id, p]) => [id, p.mark])); }
  fill<T extends { id: string; image: string }>(m: T): T {
    const had = this.held.get(m.id);
    if (had && m.image === had.mark) return { ...m, image: had.image };
    // Only pictures kept inside the world are long. The rest are file names.
    if (m.image.startsWith('data:') && m.image.length > 10000) this.held.set(m.id, { mark: mark(m.image), image: m.image });
    else this.held.delete(m.id);
    return m;
  }
  async list<T extends { id: string; image: string }>(command: string): Promise<T[]> {
    return (await invoke<T[]>(command, { known: this.known() })).map((m) => this.fill(m));
  }
}
const mark = (image: string) => {
  const part = (at: number) => image.slice(at, at + 48), n = image.length;
  return ['same', n, part(n >> 2), part(n >> 1), part(n - 48)].join('|');
};
const atlas = new Pictures(), battles = new Pictures();

const blankPage = {
  id: '',
  subtype: '',
  parent_id: null,
  icon: '',
  banner: '',
  summary: '',
  props: {},
  body: '',
  pinned: false,
  created: 0,
  updated: 0,
};

export const tauriApi: LairApi = {
  backend: 'sqlite',
  githubReleases: () => invoke('github_releases'),
  compareBuilds: (from, to) => invoke('compare_builds', { from, to }),
  installUpdate: (tag) => invoke('install_update', { tag }),
  openReleases: () => invoke('open_releases'),
  openWayfarer: (code) => invoke('open_wayfarer', { code: code ?? null }),
  readHomebrew: () => invoke('read_homebrew'),
  saveHomebrew: (store,revision,body) => invoke('save_homebrew',{store,revision,body}),
  deviceConfig: () => invoke('device_config'),
  openWorld: (folder, create = false) => { atlas.clear(); battles.clear(); return invoke('open_world', { folder, create }); },
  closeWorld: () => invoke('close_world'),
  shelf: () => invoke('shelf'),
  changeCampaign: (folder,action,name) => invoke('change_campaign',{folder,action,name}),
  forgetWorld: (folder) => invoke('forget_world', { folder }),
  pickFolder: async (title) => {
    const r = await open({ directory: true, multiple: false, title });
    return typeof r === 'string' ? r : null;
  },
  setLibrary: (path) => invoke('set_library', { path }),
  setMusicFolders: (paths) => invoke('set_music_folders', { paths }),
  addSong: async (folder, file) => invoke('add_song', new Uint8Array(await file.arrayBuffer()), {
    headers: { folder: encodeURIComponent(folder), name: encodeURIComponent(file.name) },
  }),
  addMapFile: async (file, still) => {
    const id = crypto.randomUUID(), step = 8 << 20;
    try {
      for (let at = 0; at === 0 || at < file.size; at += step)
        await invoke('add_map_part', new Uint8Array(await file.slice(at, at + step).arrayBuffer()), { headers: { id, first: at ? '0' : '1' } });
      return await invoke<string>('finish_map_file', new Uint8Array(await still.arrayBuffer()), { headers: { id, name: encodeURIComponent(file.name) } });
    } catch (error) {
      await invoke('cancel_map_file', { id }).catch(() => {});
      throw error;
    }
  },
  mapStill: (image) => image + '.webp',
  removeSong: (rel) => invoke('remove_song', { rel }),
  importObsidian: (vault) => invoke('import_obsidian', { vault }),
  wayfarer: (action, params = {}) => invoke('wayfarer', { action, params }),
  renameLinks: (from, to, skip) => invoke('rename_links', { from, to, skip }),
  addPicture: async (name, picture) => invoke('add_picture', new Uint8Array(await picture.arrayBuffer()), { headers: { name: encodeURIComponent(name) } }),
  exportMarkdown: (name, text) => invoke('export_markdown', { name, text }),
  assetUrl: (worldPath, rel) => {
    const sep = worldPath.includes('\\') ? '\\' : '/';
    return convertFileSrc(worldPath.replace(/[\\/]+$/, '') + sep + rel.replace(/\//g, sep));
  },
  listLibrary: async () => {
    const files = await invoke<Omit<LibraryFile, 'url'>[]>('list_library');
    return files.map((f) => ({ ...f, url: convertFileSrc(f.path) }));
  },
  listModules: () => invoke('list_modules'),
  saveModule: (id, manifest, code) => invoke('save_module', { id, manifest, code }),
  deleteModule: (id) => invoke('delete_module', { id }),
  getSettings: () => invoke('get_settings'),
  setSetting: (key, value) => invoke('set_setting', { key, value }),
  listTypes: () => invoke('list_types'),
  saveType: (t: PageType) => invoke('save_type', { t }),
  deleteType: (id) => invoke('delete_type', { id }),
  moveNotes: (ids, typeId) => invoke('move_notes', { ids, typeId }),
  listPages: () => invoke('list_pages'),
  threadSources: () => invoke('thread_sources'),
  noteFacts: () => invoke('note_facts'),
  noteVersions: () => invoke('note_versions'),
  noteVersion: (seq) => invoke('note_version',{seq}),
  getPage: (id) => invoke('get_page', { id }),
  savePage: (p) => invoke('save_page', { page: { ...blankPage, ...p } as Page }),
  deletePage: (id) => invoke('delete_page', { id }),
  backlinks: (id) => invoke('backlinks', { id }),
  search: (q, limit) => invoke('search', { q, limit }),
  graph: () => invoke('graph'),
  listRelations: (page) => invoke('list_relations', { page: page ?? null }),
  saveRelation: (r) => invoke('save_relation', { r: { id: '', label: '', attitude: 'neutral', note: '', ...r } as Relation }),
  deleteRelation: (id) => invoke('delete_relation', { id }),
  listBoards: () => invoke('list_boards'),
  getBoard: (id) => invoke('get_board', { id }),
  saveBoard: (b) => invoke('save_board', { board: { id: '', data: { nodes: [], edges: [] }, updated: 0, ...b } as Board }),
  deleteBoard: (id) => invoke('delete_board', { id }),
  mapPins: () => invoke('map_pins'),
  tvFullscreen: (title) => invoke('tv_fullscreen', { title }),
  onClosing: async (save) => {
    await listen('closing', () => { void save().finally(() => invoke('finish_closing')); });
  },
  closePane: (title) => invoke('close_pane', { title }),
  setZoom: async (scale) => { await invoke('set_zoom', { scale, except: TV_TITLE }); return true; },
  listBattlemaps: () => battles.list('list_battlemaps'),
  saveBattlemap: (map) => invoke('save_battlemap',{map}),
  deleteBattlemap: (id) => invoke('delete_battlemap',{id}),
  listMaps: () => atlas.list('list_maps'),
  getMap: async (id) => {
    const m = await invoke<WorldMap | null>('get_map', { id, known: atlas.known() });
    return m && atlas.fill(m);
  },
  saveMapData: ({ id, name, data }) => invoke('save_map_data', { id, name, data }),
  saveMap: (m) => invoke('save_map', { map: { id: '', image: '', data: { pins: [] }, updated: 0, ...m } as WorldMap }),
  deleteMap: (id) => invoke('delete_map', { id }),
};

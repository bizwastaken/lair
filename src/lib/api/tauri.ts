import { invoke, convertFileSrc } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';
import { TV_TITLE } from '../screenFit';
import type { LairApi, LibraryFile } from './index';
import type { Board, Page, PageType, Relation, WorldMap } from '../types';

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
  openReleases: () => invoke('open_releases'),
  openWayfarer: (code) => invoke('open_wayfarer', { code: code ?? null }),
  deviceConfig: () => invoke('device_config'),
  openWorld: (folder, create = false) => invoke('open_world', { folder, create }),
  closeWorld: () => invoke('close_world'),
  shelf: () => invoke('shelf'),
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
  closePane: (title) => invoke('close_pane', { title }),
  setZoom: async (scale) => { await invoke('set_zoom', { scale, except: TV_TITLE }); return true; },
  listBattlemaps: () => invoke('list_battlemaps'),
  saveBattlemap: (map) => invoke('save_battlemap',{map}),
  deleteBattlemap: (id) => invoke('delete_battlemap',{id}),
  listMaps: () => invoke('list_maps'),
  getMap: (id) => invoke('get_map', { id }),
  saveMap: (m) => invoke('save_map', { map: { id: '', image: '', data: { pins: [] }, updated: 0, ...m } as WorldMap }),
  deleteMap: (id) => invoke('delete_map', { id }),
};

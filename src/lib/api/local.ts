// Browser fallback that mirrors src-tauri/src/db.rs, stored in localStorage.
// Used for UI development and previews only; the desktop app uses SQLite.

import type { LairApi, LibraryFile, NoteVersion } from './index';
import type { BattleMap, Board, Page, PageType, Relation, Settings, WorldMap } from '../types';
import { extractLinks, relink, relinkCards, relinkPins, relinkText } from '../links.ts';
import { summaryOf as summary } from '../pageList.ts';

// Keep in step with note_facts in db.rs.
const FACT_KEYS=['role','status','attitude','ancestry','aliases','faction','factions','location','home','residence','settlement','region','where','poi','building','district','town','city','province','kingdom','realm','continent','world','plane','continents','realms','regions','provinces','settlements','districts','buildings','services','capital','keeper','residents','inhabitants','locals','leaders','leader','ruler','owner','giver','habitat','influence','base','headquarters','territory'];

interface Store {
  settings: Settings;
  types: PageType[];
  pages: Page[];
  relations: Relation[];
  boards?: Board[];
  maps?: WorldMap[];
  battlemaps?:BattleMap[];
  modules?:{id:string;manifest:string;code:string}[];
  versions?:(NoteVersion & {snapshot:Page})[];
}

const KEY = 'lair-world-v1';

function load(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* fall through */
  }
  return { settings: {}, types: [], pages: [], relations: [] };
}

let db = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(db));
const uid = () => crypto.randomUUID();

const byTitle = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });

function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

function remember(p:Page,deleted=false){
  const stamp=Date.now(), snapshot=structuredClone(p);
  const versions=db.versions??[];
  const seq=(versions[0]?.seq??0)+1;
  if(!deleted){
    if(snapshot.banner?.startsWith('data:'))snapshot.banner='';
    if(String(snapshot.props._gmBanner).startsWith('data:'))delete snapshot.props._gmBanner;
  }
  const first=versions.findLast(v=>v.page===p.id&&v.stamp>=stamp-stamp%300000&&!v.deleted);
  let kept=0;
  db.versions=[{seq,page:p.id,title:p.title,stamp,deleted,snapshot},...versions.filter(v=>{
    if(v.page!==p.id)return true;
    if(!deleted&&first&&v.seq>first.seq&&!v.deleted)return false;
    return ++kept<24;
  })];
}

let added: LibraryFile[] = [];
const stills = new Map<string, string>();
/** Pasted pictures. Like moving maps, they last until the page is reloaded. */
const pictures = new Map<string, string>();

export const localApi: LairApi = {
  backend: 'browser',
  async githubReleases() {
    const res = await fetch('https://api.github.com/repos/bizwastaken/lair/releases',{credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(10000)});
    if (!res.ok) throw Error('GitHub unavailable');
    return res.json();
  },
  async compareBuilds(from, to) {
    const res = await fetch(`https://api.github.com/repos/bizwastaken/lair/compare/${from}...${to}?per_page=1`,{credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(10000)});
    if (res.status === 404) return 'unknown';
    if (!res.ok) throw Error('GitHub unavailable');
    const { status, files } = await res.json();
    return status === 'ahead' && files?.length === 0 ? 'identical' : status;
  },
  async installUpdate() { throw Error('The browser preview cannot update itself.'); },
  async openReleases() { window.open('https://github.com/bizwastaken/lair/releases','_blank','noopener'); },
  async openWayfarer(code) { window.open('https://wayfarerclient.party/'+(code?'play.html?device='+encodeURIComponent(code):''),'_blank','noopener'); },
  async readHomebrew(){
    const {revision,body}=JSON.parse(localStorage.getItem('gm-homebrew')??'{"revision":0,"body":"{}"}');
    return {revision,body,store:'browser',sources:[]};
  },
  async saveHomebrew(_store,revision,body){
    const existing=JSON.parse(localStorage.getItem('gm-homebrew')??'{"revision":0}');
    if(existing.revision!==revision)throw Error('Library changed in another tab. Reload and try again.');
    localStorage.setItem('gm-homebrew',JSON.stringify({revision:revision+1,body}));
  },
  async deviceConfig() {
    return { last: 'browser', recent: ['browser'], library: null, music: [] };
  },
  async openWorld() {
    if(!db.settings.battleLibraryV1){
      const maps=db.maps??[];
      const linked=new Set(maps.flatMap(m=>m.data?.pins?.map(p=>p.map)??[]));
      const battles=db.battlemaps??=[];
      db.maps=maps.filter(m=>{
        if(/^Battle map [0-9]+$/.test(m.name)&&!linked.has(m.id)&&m.data?.pins?.length===0&&Object.keys(m.data).length===1){
          battles.push({id:m.id,name:m.name,image:m.image});
          return false;
        }
        const fight=db.settings['battle.'+m.id] as import('../../modules/vtt/scene').Scene|undefined;
        if(fight&&(fight.fog||fight.tokens?.length||fight.walls?.length||fight.strokes?.length)){
          const id=uid();
          battles.push({id,name:'Recovered encounter · '+m.name,image:''});
          db.settings['battle.'+id]=structuredClone(fight);
        }
        return true;
      });
      if(!battles.some(m=>m.id===db.settings.tableMap))delete db.settings.tableMap;
      db.settings.battleLibraryV1=true;
      save();
    }
    return structuredClone(db.settings);
  },
  async closeWorld() {},
  async shelf() {
    return [{ folder: 'browser', found: true, settings: structuredClone(db.settings) }];
  },
  async changeCampaign(folder,action,name){
    if(action!=='rename')throw Error('Campaign folders are available in the desktop app.');
    db.settings.name=name;
    save();
    return folder;
  },
  async forgetWorld() {
    return { last: null, recent: [], library: null, music: [] };
  },
  async pickFolder() {
    return null;
  },
  async setLibrary() {
    return { last: 'browser', recent: ['browser'], library: null, music: [] };
  },
  async setMusicFolders(paths) {
    return { last: 'browser', recent: ['browser'], library: null, music: paths };
  },
  // Added songs last until the preview is reloaded.
  async addSong(folder, file) {
    added.push({ path: file.name, rel: `Added music/${folder}/${file.name}`, kind: 'audio', from: 'added', url: URL.createObjectURL(file) });
  },
  // Kept until the page is reloaded: the browser's storage is too small for a video.
  async addMapFile(file, still) {
    const url = URL.createObjectURL(file) + '#' + encodeURIComponent(file.name);
    stills.set(url, URL.createObjectURL(still));
    return url;
  },
  mapStill: (image) => stills.get(image) ?? '',
  async removeSong(rel) {
    added = added.filter((f) => f.rel !== rel);
  },
  async importObsidian() {
    throw 'Importing needs the desktop app.';
  },
  async wayfarer() { throw new Error('Wayfarer requires the desktop app.'); },
  async renameLinks(from, to, skip) {
    const changed: string[] = [];
    db.pages = db.pages.map((p) => {
      if (skip.includes(p.id)) return p;
      const body = relinkText(p.body, from, to), props = relink(p.props, from, to);
      if (body === p.body && props === p.props) return p;
      remember(p);
      changed.push(p.id);
      return { ...p, body, props };
    });
    db.boards = db.boards?.map((b) => ({ ...b, data: b.data && { ...b.data, nodes: relinkCards(b.data.nodes ?? [], from, to) } }));
    for (const m of db.maps ?? []) if (!skip.includes(m.id)) relinkPins(m.data?.pins ?? [], from, to);
    save();
    return changed;
  },
  async addPicture(name, picture) {
    const [, stem, ext] = /^(.*)\.(\w+)$/.exec(name.replace(/[[\]|#/\\:*?"<>]/g, '_')) ?? ['', 'Picture', 'webp'];
    let path = `pictures/${stem}.${ext}`;
    for (let n = 2; pictures.has(path); n++) path = `pictures/${stem} (${n}).${ext}`;
    pictures.set(path, URL.createObjectURL(picture));
    return path;
  },
  async exportMarkdown(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return true;
  },
  assetUrl: (_w, rel) => pictures.get(rel) ?? rel,
  async listLibrary() {
    // Browser previews can drop a library-dev.json listing into public/.
    try {
      const r = await fetch('library-dev.json');
      return [...(r.ok ? await r.json() : []), ...added];
    } catch {
      return [...added];
    }
  },
  async listModules(){
    return Promise.all((db.modules??[]).toSorted((a,b)=>a.id.localeCompare(b.id)).map(async m=>{
      const sum=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(m.manifest.length+':'+m.manifest+m.code));
      return {folder:m.id,manifest:m.manifest,code:m.code,hash:[...new Uint8Array(sum)].map(b=>b.toString(16).padStart(2,'0')).join('')};
    }));
  },
  async saveModule(id,manifest,code){
    db.modules=(db.modules??[]).filter(m=>m.id!==id).concat({id,manifest,code});
    save();
  },
  async deleteModule(id){
    db.modules=(db.modules??[]).filter(m=>m.id!==id);
    save();
  },
  async getSettings() {
    return structuredClone(db.settings);
  },
  async setSetting(key, value) {
    db.settings[key] = value;
    save();
  },
  async listTypes() {
    return structuredClone(db.types).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  },
  async saveType(t) {
    const copy = { ...t, id: t.id || uid() };
    db.types = db.types.filter((x) => x.id !== copy.id).concat(copy);
    save();
    return copy;
  },
  async deleteType(id) {
    const used = db.pages.filter((p) => p.type_id === id).length;
    if (used) throw `${used} pages still use this type. Move or delete them first.`;
    db.types = db.types.filter((t) => t.id !== id);
    save();
  },
  async moveNotes(ids, typeId) {
    if (!db.types.some((t) => t.id === typeId)) throw 'That category does not exist.';
    const moving = db.pages.filter((p) => ids.includes(p.id) && p.type_id !== typeId);
    for (const p of moving) p.type_id = typeId;
    save();
    return moving.map((p) => p.id);
  },
  async listPages() {
    return db.pages.map(summary).sort(byTitle);
  },
  async threadSources(){
    return db.pages.map(p=>[p.id,String(p.props.status??p.props.Status??''),p.body,p.props.known===true,String(p.props.giver??p.props.Giver??'')]);
  },
  async noteFacts(){
    return db.pages.flatMap(p=>Object.entries(p.props).flatMap(([key,v])=>{
      const k=key.toLowerCase();
      if(!FACT_KEYS.includes(k)||!(Array.isArray(v)||typeof v==='string'||typeof v==='number'))return [];
      return [[p.id,k,Array.isArray(v)?structuredClone(v):String(v)] as [string,string,unknown]];
    }));
  },
  async noteVersions(){
    return (db.versions??[]).map(({snapshot,...metadata})=>metadata);
  },
  async noteVersion(seq){
    const row=db.versions?.find(v=>v.seq===seq);
    if(!row)throw Error('Version no longer available');
    return structuredClone(row.snapshot);
  },
  async getPage(id) {
    const p = db.pages.find((x) => x.id === id);
    return p ? structuredClone(p) : null;
  },
  async savePage(input) {
    const now = Date.now();
    const existing = input.id ? db.pages.find((x) => x.id === input.id) : undefined;
    const p: Page = {
      id: input.id || uid(),
      type_id: input.type_id,
      title: input.title,
      subtype: input.subtype ?? '',
      parent_id: input.parent_id ?? null,
      icon: input.icon ?? '',
      banner: input.banner ?? '',
      summary: input.summary ?? '',
      props: input.props ?? {},
      body: input.body ?? '',
      pinned: input.pinned ?? false,
      created: existing?.created || input.created || now,
      updated: now,
    };
    if(existing&&(['title','body','summary','props','subtype','type_id','parent_id'] as const)
      .some(k=>JSON.stringify(existing[k])!==JSON.stringify(p[k])))remember(existing);
    db.pages = db.pages.filter((x) => x.id !== p.id).concat(p);
    save();
    return structuredClone(p);
  },
  async deletePage(id) {
    const old=db.pages.find(p=>p.id===id);
    if(old)remember(old,true);
    db.pages = db.pages.filter((p) => p.id !== id).map((p) => (p.parent_id === id ? { ...p, parent_id: null } : p));
    db.relations = db.relations.filter((r) => r.a !== id && r.b !== id);
    save();
  },
  async backlinks(id) {
    const target = db.pages.find((p) => p.id === id);
    if (!target) return [];
    const t = target.title.trim().toLowerCase();
    return db.pages
      .filter((p) => p.id !== id && extractLinks(p.body, p.props).includes(t))
      .map(p=>({...summary(p),via:Object.keys(p.props).filter(key=>!key.startsWith('_')&&extractLinks('',p.props[key]).includes(t))}))
      .sort(byTitle);
  },
  async search(q, limit = 20) {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return db.pages
      .map((p) => {
        const hay = [p.title, p.summary, p.body].map((s) => s.toLowerCase());
        if (!terms.every((t) => hay.some((h) => h.includes(t)))) return null;
        const score = terms.reduce((s, t) => s + (hay[0].includes(t) ? 10 : 0) + (hay[1].includes(t) ? 4 : 0) + (hay[2].includes(t) ? 1 : 0), 0);
        const i = hay[2].indexOf(terms[0]);
        const raw = i >= 0 ? p.body.slice(Math.max(0, i - 40), i + 80) : p.summary;
        const snippet = escapeHtml(raw).replace(new RegExp(terms[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), (m) => `<mark>${m}</mark>`);
        return { hit: { id: p.id, title: p.title, type_id: p.type_id, snippet }, score };
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.hit);
  },
  async graph() {
    const nodes = db.pages.map(summary);
    const ids = new Map(db.pages.map((p) => [p.title.toLowerCase(), p.id]));
    const edges: [string, string][] = [];
    for (const p of db.pages) {
      for (const l of extractLinks(p.body, p.props)) {
        const d = ids.get(l);
        if (d && d !== p.id) edges.push([p.id, d]);
      }
    }
    for (const r of db.relations) edges.push([r.a, r.b]);
    return { nodes, edges };
  },
  async listRelations(page) {
    return structuredClone(db.relations.filter((r) => !page || r.a === page || r.b === page));
  },
  async saveRelation(r) {
    const rel: Relation = { id: r.id || uid(), a: r.a, b: r.b, label: r.label ?? '', attitude: r.attitude ?? 'neutral', note: r.note ?? '' };
    db.relations = db.relations.filter((x) => x.id !== rel.id).concat(rel);
    save();
    return rel;
  },
  async deleteRelation(id) {
    db.relations = db.relations.filter((r) => r.id !== id);
    save();
  },
  async listBoards() {
    return (db.boards ?? [])
      .map((b) => ({ id: b.id, name: b.name, updated: b.updated, nodes: b.data?.nodes?.length ?? 0 }))
      .sort((a, b) => b.updated - a.updated);
  },
  async getBoard(id) {
    const b = (db.boards ?? []).find((x) => x.id === id);
    return b ? structuredClone(b) : null;
  },
  async saveBoard(input) {
    const b: Board = { id: input.id || uid(), name: input.name, data: input.data ?? { nodes: [], edges: [] }, updated: Date.now() };
    db.boards = (db.boards ?? []).filter((x) => x.id !== b.id).concat(b);
    save();
    return structuredClone(b);
  },
  async deleteBoard(id) {
    db.boards = (db.boards ?? []).filter((b) => b.id !== id);
    save();
  },
  async mapPins(){
    return (db.maps??[]).filter(m=>m.data?.pins?.length||m.data?.noteId)
      .map(m=>({id:m.id,name:m.name,noteId:m.data.noteId,pins:structuredClone(m.data.pins??[])})).sort((a,b)=>a.name.localeCompare(b.name));
  },
  tvFullscreen: async () => false,
  onClosing: async (save) => { addEventListener('pagehide', () => void save()); },
  closePane: async () => {},
  setZoom: async () => false,
  async listBattlemaps(){
    return structuredClone(db.battlemaps??[]).sort((a,b)=>a.name.localeCompare(b.name));
  },
  async saveBattlemap(input){
    const list=db.battlemaps??[];
    if(input.id&&!list.some(m=>m.id===input.id))throw Error('Battlemap not found');
    const map={id:input.id||uid(),name:input.name,image:input.image};
    db.battlemaps=list.filter(m=>m.id!==map.id).concat(map);
    try{save()}catch(error){db.battlemaps=list;throw error}
    return {...map};
  },
  async deleteBattlemap(id){
    if(!db.battlemaps?.some(m=>m.id===id))return;
    db.battlemaps=db.battlemaps.filter(m=>m.id!==id);
    delete db.settings['battle.'+id];delete db.settings['scenery.'+id];
    if(db.settings.tableMap===id)delete db.settings.tableMap;
    save();
  },
  async listMaps() {
    return (db.maps ?? [])
      .map((m) => ({ id: m.id, name: m.name, image: m.image, category:m.data?.category, caption:m.data?.caption, updated: m.updated, pins: m.data?.pins?.length ?? 0 }))
      .sort((a, b) => a.name.localeCompare(b.name));
  },
  async getMap(id) {
    const m = (db.maps ?? []).find((x) => x.id === id);
    return m ? structuredClone(m) : null;
  },
  async saveMap(input) {
    const m: WorldMap = { id: input.id || uid(), name: input.name, image: input.image ?? '', data: input.data ?? { pins: [] }, updated: Date.now() };
    db.maps = (db.maps ?? []).filter((x) => x.id !== m.id).concat(m);
    save();
    return structuredClone(m);
  },
  async saveMapData({ id, name, data }) {
    const old = db.maps?.find((x) => x.id === id);
    if (!old) throw Error('Map not found');
    Object.assign(old, { name, data: structuredClone(data), updated: Date.now() });
    save();
  },
  async deleteMap(id) {
    db.maps = (db.maps ?? []).filter((m) => m.id !== id);
    save();
  },
};

/** Wipe the browser copy (dev only). */
export function resetLocal() {
  localStorage.removeItem(KEY);
  db = load();
}

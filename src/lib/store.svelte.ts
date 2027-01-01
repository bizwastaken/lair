import {homebrew} from './tools/homebrew.svelte';
import { saveWaiting } from './unsaved';
import {campaignStyle} from './styleSettings';
// App-wide state (Svelte 5 runes). Components read `app` directly and call
// the actions below; all persistence goes through `api`.

import {kindOf,type Kind,type CampaignAction} from './books';
import {detached,focusPane,noteKey} from './panes.svelte';
import {askName} from './naming.svelte';
import {askLinked} from './linking.svelte';
import {relink, relinkText, unlinkable} from './links';
import {sessionTitle} from './sessions';
import {leavePreparation, showTool, toolkit} from './toolkit.svelte';
import {emptyTabs, restoreTabs, selectTab, closeTab, mergeTabs, takeTab, type Pane} from './noteTabs';
import { wayfarer } from './tools/wayfarer.svelte';
import { pageFields } from './props/fields';
import type { Roll } from './tools/dice';
import type { Draw, Generator } from './tools/rollTables';
import type { Rolled } from './tools/widgetRolls';
import {readPrefs,type Prefs} from './prefs';
import {moduleForView,readOff,switched} from './modules/core';
import { api, type DeviceConfig } from './api';
import type { Page, PageSummary, PageType, Settings } from './types';
import { creationFolders } from './noteFolders';
import { withPage } from './pageList';
import { kindHelp } from './kindHelp';
import { missingTypes, PARTY, sidebarGroups } from './categories';
import { starterBody, missingAtlasKinds,missingCharacterKinds, missingFactionKinds, missingCreatureKinds, cardTypeAdditions, cardTypeIds, questsToThreads, PARTY_FIELDS, STARTER_TYPES } from './seed';
import { fewerDetails } from './props/retired';
import { joinSections, splitSections, sessionDefaults, templateProps, templatesFor, type Template } from './templates';
import { resolveCalendar, fmtIso, parseDate, parseYearly, yearlyIn, type Calendar, type GDate } from './calendar';

function newSidekick() {
  return {
    // Where the panel was left, so closing it mid-scene loses nothing.
    page:'' as ''|'roll'|'screen'|'rules'|'tables'|'history', thing:'', choice:'', topic:'', result:undefined as Rolled|undefined, 
    // Every roll this session, so Back can return to one.
    trail:[] as Rolled[], at:-1,
    /** Counts right-clicks on the icon, which roll the last button again. */
    again:0,
    tableDraft:null as null|{key:string;name:string;body:string;/** Result to start on, counted through the whole table. */row?:number},
    // The table open on the Customise Sidekick page.
    buttonTable:null as null|{key:string;body:string},
    source:'', dice:[] as Roll[], history:[] as Draw[], mode:'Tables' as Generator | 'Tables', option:'', query:'',
    locked:{} as Record<string,string>, previous:undefined as { name:string; parts:Record<string,string> } | undefined,
  };
}

export type View =
  | { name: 'home'; board?: boolean; desk?: 'threads'; /** Ask for the name of a new thread. */ start?: boolean }
  | { name: 'page'; id: string; edit?: boolean }
  | { name: 'type'; id: string; subtype?:string; folder?:string; find?:string }
  | { name: 'graph'; tab?: string; focus?: string }
  | { name: 'timeline' }
  | { name: 'sidebar'; category?: string }
  | { name: 'boards' }
  | { name: 'board'; id: string }
  | { name:'notepad' }
  | { name: 'maps'; place?:string; list?:boolean }
  | { name: 'map'; id: string; via?:string[]; beside?:boolean; pin?:string; place?:string }
  | { name: 'table' }
  | { name: 'settings'; tab?: string };

type MapView=Extract<View,{name:'map'|'maps'}>;

class AppState {
  ready = $state(false);
  // Shared between Sidekick and its table library, never written to a world.
  sidekick = $state(newSidekick());
  /** Folder of the open world, or null when none is open (desktop only). */
  worldPath = $state<string | null>(null);
  device = $state<DeviceConfig>({ last: null, recent: [], library: null, music: [] });
  settings = $state<Settings>({});
  style = $derived(campaignStyle(this.settings));
  prefs = $derived(readPrefs(this.settings));
  /** A campaign, a mini adventure or a one-shot. */
  kind = $derived(kindOf(this.settings));
  private modulesOff = $derived(readOff(this.settings.modulesOff,this.kind,this.settings.modulesOn));
  /** The settings window, and which page it shows. Null when closed. */
  settingsOpen = $state<{tab:string}|null>(null);
  /** Page banners show in Parchment, Light and Dark alike. Only hiding them in Appearance takes them away. */
  paintings = $derived(this.style.artwork!=='never');
  types = $state<PageType[]>([]);
  /** Replace the list or a note in it, never change one in place: a big campaign is slow to watch field by field. */
  pages = $state.raw<PageSummary[]>([]);
  /** Counts saved notes, so a refresh that began before one doesn't bring the old version back. */
  private kept=0;
  /** Refreshes begun, and the newest one shown, so an older one that finishes late changes nothing. */
  private begun=0;
  private shown=0;
  relationVersion=$state(0);
  deleting=new Set<string>();
  private writes=new Map<string, Promise<Page>>();
  private drafts=new Map<string, Page>();
  async readNote(id:string) {
    // A pane move can remount an editor before its previous save reaches SQLite.
    while(this.writes.has(id))await this.writes.get(id)!.catch(()=>undefined);
    const draft=this.drafts.get(id);
    return draft?structuredClone(draft):api.getPage(id);
  }
  setPref<K extends keyof Prefs>(key:K,value:Prefs[K]){return this.setSetting('prefsV1',{...this.prefs,[key]:value})}
  moduleOn(id:string){return !this.modulesOff.includes(id)}
  moduleIsOff(name:string){this.notify(`${name} is switched off in Modules › Switch on or off.`)}
  async setModule(id:string,on:boolean){
    const {key,value}=switched(id,on,this.modulesOff,this.settings.modulesOn);
    await this.setSetting(key,value);
  }
  /** The type used for a note made from a link to nowhere. */
  noteType = $derived(this.types.find(t=>t.id===this.prefs.newNoteType)?.id??this.types[0]?.id??'lore');
  logRoll(r:Roll){this.sidekick.dice=[r,...this.sidekick.dice].slice(0,30)}
  /** Open editors, so a change made from elsewhere joins what is being typed instead of racing it. */
  readonly editors=new Map<string,(change:(page:Page)=>void|boolean)=>Promise<void>>();
  /** `change` can return false when there was nothing to change. */
  async editNote(id:string,change:(page:Page)=>void|boolean){
    const open=this.editors.get(id);
    if(open)return open(change);
    const p=await this.readNote(id);
    if(!p)throw Error('That note does not exist.');
    if(change(p)===false)return;
    await this.savePage(p);
  }
  /** The last note renamed, for boards and maps that are open while it happens. */
  renamed=$state.raw<{from:string;to:string}|null>(null);
  private renames:Promise<void>=Promise.resolve();
  /** Keep links to a note working after its name changed. `ready` says whether the new name was saved. */
  followRename(id:string,from:string,to:string,ready:Promise<boolean>){
    const world=this.worldPath;
    return this.renames=this.renames.then(async()=>{
      if(await ready&&world===this.worldPath)await this.moveLinks(id,from,to);
    }).catch(()=>this.notify(`Some links to “${from}” could not be updated.`,'error'));
  }
  /** Ask for another name for a note, wherever it is shown. Links to it follow. */
  async renameNote(id:string){
    const world=this.worldPath,note=this.pageById.get(id);
    if(!note)return;
    const type=this.typeById.get(note.type_id);
    const to=await askName({kind:note.subtype||type?.name||'note',icon:type?.icon,note:true,rename:true,suggestion:note.title,self:id});
    if(!to||world!==this.worldPath)return;
    // An open note moves its own links, because its title may be half typed.
    const open=this.editors.has(id);
    let from='';
    try{
      await this.editNote(id,p=>{
        if(p.title===to)return false;
        from=p.title.trim();p.title=to;
      });
    }catch{return this.notify('Could not rename the note.','error')}
    if(from&&!open)await this.followRename(id,from,to,Promise.resolve(true));
  }
  private async moveLinks(id:string,from:string,to:string){
    // Capital letters make no difference to a link.
    if(from.toLowerCase()===to.toLowerCase())return;
    const other=(title:string)=>this.pages.find(p=>p.id!==id&&p.title.trim().toLowerCase()===title.toLowerCase());
    const namesake=other(from);
    if(namesake){
      if((await api.backlinks(namesake.id)).length)this.notify(`Links to “${from}” now open your other note with that name.`);
      return;
    }
    if(other(to))return this.notify(`Another note is already called “${to}”, so any links to “${from}” were left as they are.`);
    if(unlinkable(to))return this.notify(`Links can't use [ ] | or #, so any links to “${from}” were left as they are.`);
    await Promise.allSettled(this.writes.values());
    // Notes being written change in their editor, so a later save can't put the old name back.
    const own=[...new Set([...this.editors.keys(),...this.drafts.keys()])];
    let count=0;
    for(const note of own)await this.editNote(note,p=>{
      const body=relinkText(p.body,from,to),props=relink(p.props,from,to);
      if(body===p.body&&props===p.props)return false;
      p.body=body;p.props=props;count++;
    });
    const changed=await api.renameLinks(from,to,own);
    this.renamed={from,to};
    for(const [key,value] of Object.entries(this.settings))
      if(relink(value,from,to)!==value)await this.setSetting(key,relink($state.snapshot(value),from,to));
    if(changed.length)await this.refresh();
    count+=changed.length;
    if(count)this.notify(`Links in ${count} ${count===1?'note':'notes'} now say “${to}”.`);
  }
  appendToNote(id:string,text:string){
    return this.editNote(id,p=>{p.body+=(p.body?'\n\n':'')+text});
  }
  hasDraft(id:string){return this.drafts.has(id)}
  /** Before the app closes: save what was still waiting, and let saves already under way end. */
  async saveAll(){
    await saveWaiting();
    await this.renames;
    await Promise.allSettled(this.writes.values());
  }
  private async finishWrites(){
    await saveWaiting();
    await this.renames;
    await Promise.all(this.writes.values());
    if(this.drafts.size)throw Error('Save your unsaved notes before switching campaigns.');
  }
  view = $state<View>({ name: 'home' });
  // One live atlas. Detached navigation stays independent of the main window's history.
  private mapWindow = $state<MapView>({name:'maps'});
  cartography = $derived(detached.cartography ? this.mapWindow :
    this.view.name==='maps'||this.view.name==='map' ? this.view : null);
  popCartography(){
    if(this.view.name!=='map'&&this.view.name!=='maps')return;
    this.mapWindow=this.view;
    this.navigate({name:'home'});
  }
  dockCartography(){
    if(this.view.name!=='map'&&this.view.name!=='maps')this.rememberView();
    this.navigate(this.mapWindow);
    this.mapWindow={name:'maps'};
  }
  replaceMap(view:MapView){
    if(detached.cartography)this.mapWindow=view;
    else this.view=view;
  }
  history = $state<View[]>([]);
  forwardStack = $state<View[]>([]);
  noteHistory = $state<{page?:string}|null>(null);
  paletteOpen = $state(false);
  /** Page shown full screen to players (secrets hidden), or null. */
  playerView = $state<string | null>(null);
  /** Page open in the right-hand split pane, if any. */
  // Remember the note lock for the lifetime of each open tab on this device.
  readonly lockedTabs=new Set<string>();
  tabs = $state(emptyTabs());
  split = $derived(this.tabs.beside);
  private get tabKey() { return 'gamemaster.tabs.v1.'+this.worldPath; }
  private keepTabs(){
    if(!this.worldPath)return;
    try { localStorage.setItem(this.tabKey,JSON.stringify({...this.tabs,main:[...this.tabs.main,...this.popped.map(p=>p.id)],closed:[]})); }
    catch { this.notify('Could not remember the tab layout on this device.','error'); }
  }
  private syncTabs(){
    if(this.view.name==='page' && this.view.id!==this.tabs.active){
      this.view=this.tabs.active?{name:'page',id:this.tabs.active}:{name:'home'};
    }
    this.keepTabs();
  }
  /** Notes in windows of their own, and the pane each came from. They come back as tabs after a restart. */
  popped=$state.raw<{id:string;pane:Pane;at?:{x:number;y:number}}[]>([]);
  private showPopped(id:string){return this.popped.some(p=>p.id===id)&&focusPane(noteKey(id))}
  popNote(id:string,at?:{x:number;y:number}){
    if(!this.pageById.has(id)||this.showPopped(id))return;
    const pane=takeTab(this.tabs,id);
    this.popped=[...this.popped,{id,pane,at}];
    this.syncTabs();
  }
  /** The note's window has closed, so it is a tab again. */
  dockNote(id:string){
    const note=this.popped.find(p=>p.id===id);
    if(!note)return;
    this.popped=this.popped.filter(p=>p!==note);
    this.moveTab(id,note.pane);
  }
  moveTab(id:string,pane:Pane,before?:string|null){
    if(!this.pageById.has(id)||this.showPopped(id))return;
    leavePreparation();
    if(pane==='main' && this.tabs.active!==id)this.rememberView();
    this.lockNew(id);
    selectTab(this.tabs,id,pane,before);
    if(pane==='main')this.view={name:'page',id};
    else if(this.view.name==='map')this.view.beside=true;
    this.syncTabs();
  }
  /** With "Open notes locked" on, a note that wasn't in a tab opens for reading. */
  private lockNew(id:string){
    if(this.prefs.openLocked&&!this.tabs.main.includes(id)&&!this.tabs.side.includes(id))this.lockedTabs.add(id);
  }
  closeTab(id:string){
    if(this.tabs.locked.includes(id))return this.notify('Unpin this tab before closing it.');
    this.lockedTabs.delete(id);
    closeTab(this.tabs,id);
    this.syncTabs();
  }
  pinTab(id:string){
    const list=this.tabs.locked;
    this.tabs.locked=list.includes(id)?list.filter(k=>k!==id):[...list,id];
    this.keepTabs();
  }
  reopenTab(){
    const entry=this.tabs.closed.at(-1);
    if(entry)this.moveTab(entry.id,entry.pane);
    else this.notify('No recently closed notes.');
  }
  joinPanes(){
    mergeTabs(this.tabs);
    this.keepTabs();
  }
  cycleTab(pane:Pane,step:number){
    const list=this.tabs[pane];
    if(!list.length)return;
    const current=list.indexOf((pane==='main'?this.tabs.active:this.split)??'');
    const next=current<0?(step>0?0:list.length-1):(current+step+list.length)%list.length;
    this.moveTab(list[next],pane);
  }
  splitPad: { id: string; append(text: string): Promise<Page> } | null = null;
  gallery = $state<null | {quick:true} | {
    quick:false; type:PageType; folders:ReturnType<typeof creationFolders>;
    title?:string; template?:Template; blank?:boolean;inside?:string;
  }>(null);
  toast = $state<{ text: string; kind: 'info' | 'error' } | null>(null);

  typeById = $derived(new Map(this.types.map((t) => [t.id, t])));
  /** The sidebar's groups and categories, hidden ones included. */
  categories = $derived(sidebarGroups(this.types, this.settings.sidebarV1));
  categoryById = $derived(new Map(this.categories.flatMap((g) => g.cats).map((c) => [c.id, c])));
  /** What the DM calls a kind of note, such as Atlas or Party. */
  categoryName(typeId: string, party = false) {
    return this.categoryById.get(party ? PARTY : typeId)?.name ?? this.typeById.get(typeId)?.plural ?? 'Pages';
  }
  pageById = $derived(new Map(this.pages.map((p) => [p.id, p])));
  pageByTitle = $derived(new Map(this.pages.map((p) => [p.title.toLowerCase(), p])));
  visited = $derived.by(() => {
    const ids = new Set([...this.history, this.view].reverse().flatMap(v => v.name === 'page' ? [v.id] : []));
    return [...ids].flatMap(id => this.pageById.get(id) ?? []).slice(0, 7);
  });
  recent = $derived([...this.pages].sort((a, b) => b.updated - a.updated).slice(0, 8));
  pinned = $derived(this.pages.filter((p) => p.pinned));
  /** The world's in-world calendar (imported from Calendarium or edited in Settings). */
  calendar = $derived<Calendar>(resolveCalendar(this.settings.calendar as Partial<Calendar>|undefined));
  /** The in-world "today". */
  today = $derived<GDate>(parseDate(this.settings.today) ?? { year: this.calendar.harptos?1492:1, month: 0, day: 1 });
  /** Pages with an in-world date, for the calendar and timeline. */
  dated = $derived(
    this.pages
      .map((p) => ({ page: p, start: parseDate(p.date), end: parseDate(p.end) }))
      .filter((d): d is { page: PageSummary; start: GDate; end: GDate | null } => !!d.start),
  );

  /** Pages whose date comes round every year, such as birthdays and holidays. */
  yearly = $derived(this.pages.flatMap((page) => { const on = parseYearly(page.date); return on ? [{ page, on }] : []; }));
  /** Everything on the calendar in one year, yearly dates included. */
  datedIn(year: number) {
    return [...this.dated, ...this.yearly.flatMap(({ page, on }) => { const at = yearlyIn(this.calendar, on, year); return at ? [{ page, ...at }] : []; })];
  }

  customTemplates = $derived<Template[]>(((this.settings.templates as Template[]) ?? []).map((t) => ({ ...t, custom: true })));

  removedTemplates = $derived((this.settings.removedTemplates as string[] | undefined) ?? []);
  templatesFor(typeId: string | null, includeRemoved=false) {
    const ids=cardTypeIds(this.types);
    return templatesFor(null,this.customTemplates).filter(t=>includeRemoved||t.custom||!this.removedTemplates.includes(t.id)).map(t=>{
      if(t.custom)return t;
      const id=ids.get(t.typeId)??t.typeId;
      const subtype=this.typeById.get(id)?.subtypes.find(s=>s.toLowerCase()===t.subtype?.toLowerCase())??t.subtype;
      return {...t,typeId:id,subtype,fields:t.fields?.map(f=>f.ref?{...f,ref:ids.get(f.ref)??f.ref}:f)};
    }).filter(t=>!typeId||t.typeId===typeId);
  }

  quickCreate(){
    this.paletteOpen=false;
    this.gallery={quick:true};
  }

  chooseNote(typeId:string, options:{title?:string;folder?:string;template?:Template;blank?:boolean;inside?:string;only?:(folder:string)=>boolean}={}){
    const type=this.typeById.get(typeId);
    if(!type)return;
    const key=[...cardTypeIds(this.types)].find(([,id])=>id===typeId)?.[0]??typeId;
    const folders=creationFolders(key,type,this.pages).filter(f=>(!options.folder||f.label===options.folder)&&(!options.only||options.only(f.label)));
    this.paletteOpen=false;
    if(!folders.length){
      return options.template?this.createFrom(options.template,options.title):this.newPage(typeId,options.title);
    }
    this.gallery={quick:false,type,folders,...options};
  }

  openGallery(typeId: string | null = null) {
    this.paletteOpen = false;
    this.gallery=null;
    toolkit.templateFilter={typeId};
    showTool('Templates');
  }

  createFrom(t: Template, title = '', props: Record<string, unknown> = {}, inside: string | null = null) {
    return this.newPage(t.typeId, title, { subtype: t.subtype ?? '', body: t.body, props: {...sessionDefaults(t,fmtIso(this.today)), ...templateProps(t), ...props}, ...(inside?{parent_id:inside}:{}) });
  }

  /** A new party member from their template, wherever the button is. */
  newPartyMember(typeId = cardTypeIds(this.types).get('character') ?? 'character') {
    const t = this.templatesFor(typeId).find((t) => !t.custom && t.subtype === 'Party member');
    return t ? this.createFrom(t) : this.newPage(typeId, '', { subtype: 'Party member' });
  }

  /** A filled-in party member, saved without leaving the current page. */
  addPartyNote(title: string, props: Record<string, unknown>) {
    const typeId = cardTypeIds(this.types).get('character') ?? 'character';
    const t = this.templatesFor(typeId).find((t) => !t.custom && t.subtype === 'Party member');
    return this.savePage({ type_id: typeId, title, subtype: 'Party member', body: t?.body ?? starterBody(this.typeById.get(typeId), false), props: { ...(t ? templateProps(t) : {}), ...props } });
  }

  /** Save a page's body as a reusable template. Prompts are kept; written text is dropped. */
  async saveTemplate(page: Page, name: string, keepText: boolean) {
    const body = keepText ? page.body : joinSections(splitSections(page.body).map((s) => ({ ...s, content: '' })));
    const t: Template = { id: `mine-${Date.now().toString(36)}`, name, typeId: page.type_id, subtype: page.subtype || undefined, description: `Saved from ${page.title}.`, body, fields: pageFields(page), custom: true };
    await this.storeTemplate(t);
  }

  async storeTemplate(t:Template){
    const existing=this.customTemplates.some(row=>row.id===t.id);
    const list=existing?this.customTemplates.map(row=>row.id===t.id?t:row):[...this.customTemplates,t];
    await this.setSetting('templates',list);
    this.notify(`Saved “${t.name}” to your templates.`);
  }

  /** One line on what a kind of note is, or '' for kinds you made up. */
  explain(typeId: string, kind: string) {
    return kindHelp([...cardTypeIds(this.types)].find(([, id]) => id === typeId)?.[0] ?? typeId, kind);
  }

  async deleteTemplate(t:Template){
    if(t.custom)await this.setSetting('templates',this.customTemplates.filter(row=>row.id!==t.id));
    else await this.setSetting('removedTemplates',[...new Set([...this.removedTemplates,t.id])]);
  }

  async restoreTemplates(id?:string){
    await this.setSetting('removedTemplates',id?this.removedTemplates.filter(key=>key!==id):[]);
    this.notify(id?'Template restored.':'Built-in templates restored.');
  }

  /** A new event dated to one day. */
  newEvent(on: GDate) {
    return this.newPage(this.typeById.has('event') ? 'event' : (this.types[0]?.id ?? 'lore'), '', { props: { 'fc-date': fmtIso(on) } });
  }

  setToday(d: GDate) {
    return this.setSetting('today', fmtIso(d));
  }

  async init() {
    this.device = await api.deviceConfig();
    if (this.device.last) {
      try {
        await this.openWorld(this.device.last);
      } catch {
        // The USB may be unplugged: fall back to the world picker.
        this.worldPath = null;
      }
    }
    this.ready = true;
  }

  async openWorld(folder: string, create = false) {
    await this.finishWrites();
    this.settings = await api.openWorld(folder, create);
    try { await homebrew.open(folder,$state.snapshot(this.settings)); }
    catch { this.notify('Could not load the shared Library. Reopen the campaign to retry.','error'); }
    wayfarer.reset();
    this.lockedTabs.clear();
    this.tabs=emptyTabs();this.popped=[];
    this.sidekick = newSidekick();
    this.worldPath = folder;
    this.view = { name: 'home' };
    this.history = [];
    this.forwardStack=[];this.noteHistory=null;
    await this.refresh();
    try { this.tabs=restoreTabs(localStorage.getItem(this.tabKey),this.pageById); }
    catch { this.tabs=emptyTabs(); }
    if(this.tabs.active&&this.prefs.startView==='home')this.tabs.active=null;
    if(this.tabs.active)this.view={name:'page',id:this.tabs.active};
    this.device = await api.deviceConfig();
    this.rejoinWayfarer();
  }

  /** Carry on with the campaign this world last used, when this computer is already approved. */
  rejoinWayfarer() {
    if (!this.moduleOn('wayfarer')) return;
    const { wayfarerCampaign: campaign, wayfarerLater: later, wayfarerLoginKey: key } = this.settings;
    // An earlier version approved each campaign by itself. That login becomes this computer's.
    const old = this.worldPath && key ? { world: this.worldPath, key: key as string } : undefined;
    void wayfarer.resume(campaign as string | undefined, Array.isArray(later) ? later as string[] : [], old);
  }

  showStatOnly=$state(false);

  statOnly(page:PageSummary){
    const links=this.settings.referenceLinks as Record<string,string>|undefined;
    return !!page.stat_only && !!links?.[page.id];
  }

  async closeWorld() {
    try { await this.finishWrites(); }
    catch { return this.notify('Save your unsaved notes before switching campaigns.','error'); }
    await api.closeWorld();
    this.settingsOpen=null;
    wayfarer.reset();
    this.history = [];
    this.forwardStack=[];this.noteHistory=null;
    this.sidekick = newSidekick();
    this.lockedTabs.clear();
    this.tabs=emptyTabs();this.popped=[];
    this.view={name:"home"};
    this.worldPath = null;
    this.types = [];
    this.pages = [];
    this.settings = {};
    this.device = await api.deviceConfig();
  }

  async refresh() {
    const turn=++this.begun;
    let kept=this.kept;
    let [types, pages] = await Promise.all([api.listTypes(), api.listPages()]);
    if(this.settings.onboarded && !this.settings.cardTypesV1){
      const updates=cardTypeAdditions(types);
      for(const type of updates)await api.saveType(type);
      if(updates.length) types=await api.listTypes();
      await this.setSetting('cardTypesV1',true);
    }
    if(this.settings.onboarded&&!this.settings.atlasKindsV2){
      const location=types.find(t=>t.id===cardTypeIds(types).get('location'));
      if(location){
        const additions=missingAtlasKinds(location.subtypes,!!this.settings.atlasKindsV1);
        if(additions.length){
          await api.saveType({...location,subtypes:[...location.subtypes,...additions]});
          types=await api.listTypes();
        }
        await this.setSetting('atlasKindsV2',true);
      }
    }
    // One-shots used to start without the timer, weather and long rest their Dashboard now shows.
    if(this.settings.onboarded&&this.kind==='oneshot'&&!this.settings.oneShotDeskV1){
      const off=this.settings.modulesOff;
      if(Array.isArray(off))await this.setSetting('modulesOff',off.filter(id=>id!=='travel'&&id!=='timer'));
      await this.setSetting('oneShotDeskV1',true);
    }
    if(this.settings.onboarded&&!this.settings.creatureKindsV1){
      const creature=types.find(t=>t.id===cardTypeIds(types).get('creature'));
      if(creature){
        const additions=missingCreatureKinds(creature.subtypes);
        if(additions.length){
          await api.saveType({...creature,subtypes:[...creature.subtypes,...additions]});
          types=await api.listTypes();
        }
        await this.setSetting('creatureKindsV1',true);
      }
    }
    if(this.settings.onboarded&&!this.settings.characterKindsV1){
      const people=types.find(t=>t.id===cardTypeIds(types).get('character'));
      if(people){
        const additions=missingCharacterKinds(people.subtypes);
        if(additions.length){
          await api.saveType({...people,subtypes:[...people.subtypes,...additions]});
          types=await api.listTypes();
        }
        await this.setSetting('characterKindsV1',true);
      }
    }
    if(this.settings.onboarded&&!this.settings.factionKindsV1){
      const faction=types.find(t=>t.id===cardTypeIds(types).get('faction'));
      if(faction){
        const additions=missingFactionKinds(faction.subtypes);
        if(additions.length){
          await api.saveType({...faction,subtypes:[...faction.subtypes,...additions]});
          types=await api.listTypes();
        }
        await this.setSetting('factionKindsV1',true);
      }
    }
    if(this.settings.onboarded&&!this.settings.notepadV1){
      if(!types.some(t=>t.id==='notepad')){
        await api.saveType({id:'notepad',name:'Notepad',plural:'Notepads',icon:'feather',
          color:types.find(t=>t.id==='session')?.color??STARTER_TYPES[0].color,
          subtypes:['Idea','Clue','Rumour','Reminder'],fields:[],body_template:'',sort:Math.max(0,...types.map(t=>t.sort))+1});
        types=await api.listTypes();
      }
      await this.setSetting('notepadV1',true);
    }
    if(this.settings.onboarded&&!this.settings.fewerDetailsV1){
      const changed=fewerDetails(types,cardTypeIds(types));
      for(const t of changed)await api.saveType(t);
      if(changed.length)types=await api.listTypes();
      await this.setSetting('fewerDetailsV1',true);
    }
    if(this.settings.onboarded&&!this.settings.questsToThreadsV1){
      const event=cardTypeIds(types).get('event');
      const changed=questsToThreads(types,pages.filter(p=>p.type_id===event).map(p=>p.subtype));
      for(const t of changed)await api.saveType(t);
      if(changed.length)types=await api.listTypes();
      await this.setSetting('questsToThreadsV1',true);
    }
    // Worlds made before party cards existed get the party fields added once.
    const ch = types.find((t) => t.id === 'character');
    if (ch && !ch.fields.some((f) => f.key === 'player')) {
      await api.saveType({ ...ch, fields: [...ch.fields, ...PARTY_FIELDS] });
      types = await api.listTypes();
    } else if (ch && ch.fields.some((f) => f.key === 'player' && !f.subtypes)) {
      // Party fields only show on party members.
      const party = new Set(PARTY_FIELDS.map((f) => f.key));
      await api.saveType({ ...ch, fields: ch.fields.map((f) => (party.has(f.key) && !f.subtypes ? { ...f, subtypes: ['Party member'] } : f)) });
      types = await api.listTypes();
    }
    // Events learned to be periods (an end date) after v0.1.
    const ev = types.find((t) => t.id === 'event');
    if (ev && !ev.fields.some((f) => f.key === 'fc-end')) {
      const fields = [...ev.fields];
      const at = fields.findIndex((f) => f.key === 'fc-date') + 1;
      fields.splice(at, 0, { key: 'fc-end', label: 'Ends (for periods)', kind: 'gamedate' });
      await api.saveType({ ...ev, fields });
      types = await api.listTypes();
    }
    // A tool can still save to a built-in type this world removed. Bring the type back, so the note is listed.
    const known = new Set(types.map((t) => t.id));
    const lost = missingTypes(types).filter((t) => !known.has(t.id) && pages.some((p) => p.type_id === t.id));
    if (lost.length) {
      for (const t of lost) await api.saveType(t);
      types = await api.listTypes();
    }
    while(kept!==this.kept){
      kept=this.kept;
      pages=await api.listPages();
    }
    if(turn<this.shown)return;
    this.shown=turn;
    this.types = types;
    this.pages = pages;
  }

  /** Put a saved note in the list without reading every other note again. */
  private async keep(saved: Page, world: string | null) {
    if (world !== this.worldPath) return;
    this.kept++;
    // refresh() brings back a built-in type this campaign had removed.
    if (!this.typeById.has(saved.type_id)) return this.refresh();
    this.pages = withPage(this.pages, saved);
  }

  async changeCampaign(folder:string,action:CampaignAction,name=''){
    name=name.trim();
    if(action==='rename'&&!name)throw Error('Enter a campaign name.');
    const active=this.worldPath===folder;
    if(active)await this.finishWrites();
    const next=await api.changeCampaign(folder,action,name);
    if(active&&this.worldPath===folder){
      this.worldPath=next;
      this.settings={...this.settings,name};
      this.keepTabs();
    }else if(next!==folder){
      try{
        const key='gamemaster.tabs.v1.';
        const tabs=localStorage.getItem(key+folder);
        if(tabs)localStorage.setItem(key+next,tabs);
      }catch{this.notify('Could not transfer the tab layout.','error')}
    }
    if(next!==folder)try{localStorage.removeItem('gamemaster.tabs.v1.'+folder)}catch{}
    this.device=await api.deviceConfig();
    return next;
  }

  async setSetting(key: string, value: unknown) {
    if(key==='name'&&this.settings.onboarded&&this.worldPath){
      await this.changeCampaign(this.worldPath,'rename',String(value));
      return;
    }
    // Older books have no stored kind and retain their campaign default.
    if (key === 'kind' && this.settings.onboarded) return;
    this.settings = { ...this.settings, [key]: value };
    await api.setSetting(key, value);
  }

  /** Finish onboarding: save answers and seed starter types once. */
  async createWorld(answers: { name: string; kind?: Kind }) {
    if (!this.types.length) for (const t of STARTER_TYPES) await api.saveType(t);
    await this.setSetting('name', answers.name);
    await this.setSetting('kind', answers.kind ?? 'campaign');
    await this.setSetting('onboarded', true);
    await this.refresh();
  }

  private navigate(v:View){
    const core=moduleForView(v.name);
    if(core&&!this.moduleOn(core.id))v={name:'home'};
    if(v.name==='page'&&this.showPopped(v.id))return;
    leavePreparation();
    if(v.name==='page'){
      if(!v.edit)this.lockNew(v.id);
      selectTab(this.tabs,v.id,'main');
    }
    else this.tabs.active=null;
    this.view=v;
    this.paletteOpen=false;
    this.keepTabs();
  }
  private rememberView(){
    this.history=[...this.history.slice(-30),this.view];
    this.forwardStack=[];
  }
  go(v: View) {
    if(v.name==='settings'){this.paletteOpen=false;this.settingsOpen={tab:v.tab??'general'};return}
    const core=moduleForView(v.name);
    if(core&&!this.moduleOn(core.id)){this.paletteOpen=false;return this.moduleIsOff(core.name)}
    if(v.name==='page' && (!this.pageById.has(v.id)||this.deleting.has(v.id)||this.showPopped(v.id)))return;
    if((v.name==='map'||v.name==='maps')&&detached.cartography){
      if(v.name==='map'||v.place||v.list)this.replaceMap(v);
      this.paletteOpen=false;
      focusPane('cartography');
      return;
    }
    if(v.name!=='page'||this.tabs.active!==v.id)this.rememberView();
    this.navigate(v);
  }

  openSplit(id: string) {
    leavePreparation();
    if(this.tabs.active===id)return;
    this.moveTab(id,'side');
  }

  /** Ctrl/Cmd or Shift click opens a page in the split pane instead. */
  openPage(id: string, e?: MouseEvent) {
    if (e && (e.ctrlKey || e.metaKey || e.shiftKey)) this.openSplit(id);
    else this.go({ name: 'page', id });
  }

  back() {
    if(toolkit.current){leavePreparation();return}
    const prev = this.history.at(-1);
    if (!prev) return;
    this.history = this.history.slice(0, -1);
    this.forwardStack.push(this.view);
    this.navigate(prev);
  }

  forward(){
    const next=this.forwardStack.pop();
    if(!next)return;
    this.history.push(this.view);
    this.navigate(next);
  }

  /** Sessions are usually numbered, so their name starts filled in. */
  private nextSession(typeId: string, subtype = '') {
    if (typeId !== cardTypeIds(this.types).get('session') || /^(scene|one-shot)$/i.test(subtype)) return '';
    return sessionTitle(this.pages.filter((p) => p.type_id === typeId && p.subtype !== 'Scene' && !(this.kind === 'oneshot' && p.subtype === 'One-shot')).length, this.pageByTitle);
  }

  openTitle(title: string) {
    const p = this.pageByTitle.get(title.trim().toLowerCase());
    if (p) this.go({ name: 'page', id: p.id });
    else void this.offerNote(title.trim());
  }

  /** Ask what a link to nowhere should become, and make it. The page you are on stays open unless you choose to go. */
  async offerNote(title: string): Promise<Page | null> {
    const world = this.worldPath;
    const answer = await askLinked(title);
    if (!answer || world !== this.worldPath) return null;
    try {
      const { typeId, kind } = answer;
      const type = this.typeById.get(typeId), session = cardTypeIds(this.types).get('session') === typeId;
      const t = kind ? this.templatesFor(typeId).find((t) => !t.custom && (session ? t.name === kind : t.subtype?.toLowerCase() === kind.toLowerCase())) : undefined;
      const p = await this.savePage({ type_id: typeId, title, subtype: session ? t?.subtype ?? '' : kind,
        body: t?.body ?? starterBody(type, session), props: t ? { ...sessionDefaults(t, fmtIso(this.today)), ...templateProps(t) } : {} });
      if (answer.open) this.go({ name: 'page', id: p.id, edit: true });
      else this.notify(`Created “${title}”.`);
      return p;
    } catch {
      this.notify('Could not create the note.', 'error');
      return null;
    }
  }

  /** Without a title, ask for one first. Null means it was cancelled and nothing was made. */
  async newPage(typeId: string, title = '', extra: Partial<Page> = {}, suggestion = ''): Promise<Page | null> {
    const type = this.typeById.get(typeId);
    const world = this.worldPath;
    const name = title.trim() || await askName({ kind: extra.subtype || type?.name || 'Page', icon: type?.icon, note: true, suggestion: suggestion || this.nextSession(typeId, extra.subtype) });
    if (!name || world !== this.worldPath) return null;
    const p = await this.savePage({ type_id: typeId, title: name, body: starterBody(type,cardTypeIds(this.types).get('session')===typeId), ...extra });
    this.go({ name: 'page', id: p.id, edit: true });
    return p;
  }

  async savePage(p: Partial<Page> & { type_id: string; title: string }) {
    const world=this.worldPath;
    const write=async()=>{
      // An old version of a note can belong to a category that has since been removed.
      if(!this.typeById.has(p.type_id)&&!STARTER_TYPES.some(t=>t.id===p.type_id))p={...p,type_id:this.noteType};
      if(!p.id&&p.type_id===cardTypeIds(this.types).get('session')){
        p={...p,props:{_sessionLayout:this.prefs.sessionLayout,...p.props}};
      }
      const saved=await api.savePage(p);
      await this.keep(saved,world);
      return saved;
    };
    if(!p.id)return write();
    if(this.deleting.has(p.id)||!this.pageById.has(p.id))throw Error('This page has been deleted.');
    const id=p.id, previous=this.writes.get(id);
    const pending=previous?previous.then(write,write):write();
    this.writes.set(id,pending);
    try{
      const saved=await pending;
      this.drafts.delete(id);
      return saved;
    }catch(error){
      if(p.body!==undefined && p.props!==undefined && p.created!==undefined)this.drafts.set(id,p as Page);
      throw error;
    }finally{
      if(this.writes.get(id)===pending)this.writes.delete(id);
    }
  }

  /** File notes under another type. Open ones change in their editor, so a later save can't put them back. */
  async moveNotes(ids: string[], typeId: string) {
    await Promise.all(ids.map((id) => this.writes.get(id)?.catch(() => undefined)));
    if (ids.some((id) => this.drafts.has(id))) throw Error('Some of these notes have changes that are not saved yet.');
    const open = ids.filter((id) => this.editors.has(id));
    for (const id of open) await this.editNote(id, (p) => { p.type_id = typeId; });
    const moved = await api.moveNotes(ids.filter((id) => !open.includes(id)), typeId);
    // An editor reports a failed save by keeping a draft.
    if (open.some((id) => this.drafts.has(id))) throw Error('Some of these notes could not be saved.');
    return [...open, ...moved];
  }

  async deletePage(id: string) {
    if(this.deleting.has(id))return;
    this.deleting.add(id);
    try {
      await this.writes.get(id)?.catch(()=>undefined);
      await api.deletePage(id);
      this.drafts.delete(id);
    }
    catch(error){this.deleting.delete(id); throw error}
    this.lockedTabs.delete(id);
    this.popped=this.popped.filter(p=>p.id!==id);
    closeTab(this.tabs,id,true);
    if(this.noteHistory?.page===id)this.noteHistory=null;
    if(this.playerView===id)this.playerView=null;
    this.pages=this.pages.filter(page=>page.id!==id);
    this.forwardStack=this.forwardStack.filter(v=>v.name!=='page'||v.id!==id);
    this.history=this.history.filter(v=>v.name!=='page'||v.id!==id);
    this.syncTabs();
    try { await this.refresh(); } finally {this.deleting.delete(id)}
  }

  /** Turn a stored image reference (data URL, web URL or world-relative path) into a loadable URL. */
  asset(src: string | undefined | null): string {
    if (!src) return '';
    if (/^(data:|https?:|blob:|asset:)/.test(src)) return src;
    return this.worldPath ? api.assetUrl(this.worldPath, src) : src;
  }

  notify(text: string, kind: 'info' | 'error' = 'info') {
    this.toast = { text, kind };
    setTimeout(() => {
      if (this.toast?.text === text) this.toast = null;
    }, kind==='error'?4000:3200);
  }
}

export const app = new AppState();

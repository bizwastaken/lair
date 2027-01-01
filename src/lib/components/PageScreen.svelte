<script lang="ts">
  import {showTool,toolkit} from '../toolkit.svelte';
  import type {Purse} from '../tools/currency';
  import NoteReference from '../tools/NoteReference.svelte';
  import Heraldry from './Heraldry.svelte';
  import type {Arms} from '../heraldry';
  import ShopReference from '../tools/ShopReference.svelte';
  import SessionNavigation from './SessionNavigation.svelte';
  import {completedSession,insertSessionSection,sessionLayout,sessionLayouts,sessionSections,type SessionLayout} from '../editor/sessionLayout';
  import SceneRow from './SceneRow.svelte';
  import SessionScenes from '../tools/SessionScenes.svelte';
  import SessionEncounters from '../tools/SessionEncounters.svelte';
  import { tick, untrack } from 'svelte';
  import { fmtStored } from '../calendar';
  import { app } from '../store.svelte';
  import { askName } from '../naming.svelte';
  import { beforeClosing } from '../unsaved';
  import { api } from '../api';
  import { embedTitles, render } from '../markdown';
  import { asLink, extractLinks, linkTitle } from '../links';
  import {cardTypeIds} from '../seed';
  import {templateProps} from '../templates';
  import {collectLinks,settlements} from '../connections';
  import ConnectedNotes from './ConnectedNotes.svelte';
  import { fileToDataUrl, pickImage } from '../image';
  import { linkMenu, pageMenu, pointMenu, showMenu, tvPicture } from '../contextmenu.svelte';
  import type { Page, PageSummary, Relation } from '../types';
  import FactHeading from './FactHeading.svelte';
  import Icon from './Icon.svelte';
  import Painting, { galleries } from './Painting.svelte';
  import LinkInput from './LinkInput.svelte';
  import Relations from './Relations.svelte';
  import UnlinkedMentions from './UnlinkedMentions.svelte';
  import {headings,reorder} from '../editor/sections';
  import NoteFinder from '../editor/NoteFinder.svelte';
  let finder=$state<NoteFinder>();
  import LiveEditor from '../editor/LiveEditor.svelte';
  import PropInput from '../props/PropInput.svelte';
  import AddProperty from '../props/AddProperty.svelte';
  import { allFields, hasValue, pageFields, saysNothing } from '../props/fields';
  import { noteKinds, isPartyMember, sessionCategory } from '../noteFolders';
  import { isWorldFact,referenceRows } from '../props/reference';
  import type { Field } from '../types';

  import PaneButton from './PaneButton.svelte';
  import {noteKey} from '../panes.svelte';
  let { id, secondary = false, popped = false }: { id: string; edit?: boolean; secondary?: boolean; popped?: boolean } = $props();

  let page = $state<Page | null>(null);
  let findingPins=$state(true);
  let linkedMaps=$state<{id:string;name:string}[]>([]);
  let atlas=$state<{id:string;name:string;pin:string}[]>([]);
  let revision=0;
  let backlinks = $state<PageSummary[]>([]);
  let relations = $state<Relation[]>([]);
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  let saved = $state(true);
  let confirmDelete = $state(false);
  let tab = $state<'page' | 'links'>('page');
  const secrets=$derived(app.settings.showSecrets!==false);
  async function jumpToText(start:number){
    tab='page';
    let offset=0;
    if(sessionSlice){
      let index=noteSections.findIndex(section=>start>=section.from&&start<section.to);
      if(index===-1)index=noteSections.findIndex(section=>section.from>start);
      if(index!==-1){selectedSection=index;offset=noteSections[index].from}
    }
    await tick();
    editor?.jump(Math.max(0,start-offset));
  }
  function selectSessionSection(index:number){
    selectedSection=index;
    root?.querySelector('.wiki')?.scrollIntoView({block:'start'});
  }
  function referenceClick(event:MouseEvent){
    const link=(event.target as HTMLElement).closest<HTMLAnchorElement>('a.wikilink[data-title]');
    if(link?.dataset.title){event.preventDefault();openTitle(link.dataset.title,event)}
  }
  function toggleClue(from:number,check:RegExpMatchArray){
    if(!page||locked)return;
    const at=from+check.index!+check[1].length;
    page.body=page.body.slice(0,at)+(check[2]===' '?'x':' ')+page.body.slice(at+1);
    touch();
  }
  let showProps = $state(false);
  let sessionTools=$state(false);
  function sessionPanel(tools:boolean){
    menu=false;
    sessionTools=tools&&!sessionTools;
    showProps=!tools&&!showProps;
    if(showProps||sessionTools)root?.querySelector('.wiki')?.scrollIntoView({block:'start'});
  }
  let referenceOpen=$state(false);
  const propertiesKey=$derived('hideProperties.'+id);
  const hideProperties=$derived(app.settings[propertiesKey]===true);
  function toggleProperties(){
    menu=false;
    showProps=false;
    editingFact='';
    referenceOpen=hideProperties;
    void app.setSetting(propertiesKey,!hideProperties).catch(()=>app.notify('Could not save the properties display preference.','error'));
  }
  let overImage=$state(false);
  let menu = $state(false);

  const type = $derived(page ? app.typeById.get(page.type_id) : undefined);

  async function load(pid: string) {
    const p = await app.readNote(pid);
    if(pid!==id)return;
    page = p;named=p?.title??'';selectedSection=0;listHidden=false;layoutOpen=false;confirmLayout=undefined;
    saved=!app.hasDraft(pid);revision++;
    atlas=[];linkedMaps=[];findingPins=true;
    if(p&&p.type_id!==cardTypeIds(app.types).get('session'))api.mapPins().then(maps=>{
      if(pid!==id)return;
      linkedMaps=maps.filter(m=>m.noteId===pid);
      atlas=maps.flatMap(m=>m.pins.filter(pin=>pin.pageId?pin.pageId===pid:
        !!pin.title&&linkTitle(pin.title).toLowerCase()===p.title.toLowerCase()).map(pin=>({id:m.id,name:m.name,pin:pin.id})));
    }).catch(()=>app.notify('Could not find this note on the atlas.','error')).finally(()=>{if(pid===id)findingPins=false});
    confirmDelete = false;
    tab = 'page';
    referenceOpen=false;
    sessionTools=false;showProps = false;editingFact='';
  }

  $effect(()=>{
    void app.pages;
    if(!page||session)return;
    void app.relationVersion;
    let current=true;
    const pid=id;
    Promise.all([api.backlinks(pid),api.listRelations(pid)]).then(([sources,edges])=>{
      if(current){backlinks=sources;relations=edges}
    }).catch(()=>{if(current)app.notify('Could not refresh connections.','error')});
    return ()=>{current=false};
  });

  const ids=$derived(cardTypeIds(app.types));
  const kinds=$derived(new Map([...ids].map(([key,v])=>[v,key])));
  const kind=$derived(kinds.get(page?.type_id??'')??page?.type_id??'');
  const currencies=$derived(kind==='location'?(app.settings.purseV1 as Purse|undefined)?.currencies?.filter(c=>c.nations.includes(id))??[]:[]);
  const settlement=$derived(kind==='location'&&settlements.test(page?.subtype??''));
  const stock=$derived((app.settings.shopsV1 as {id:string;page?:string}[]|undefined)?.find(s=>s.page===page?.id));
  const visibleSubtype=$derived(kind==='session' && (sessionCategory(page?.subtype??'')||page?.subtype==='One-shot') ? '' : page?.subtype);
  const session=$derived(kind==='session');
  const layoutKey=$derived('sessionLayout.'+id);
  const activeLayout=$derived(sessionLayout(app.settings[layoutKey]??page?.props._sessionLayout));
  let listHidden=$state(false);
  let barHeight=$state(42);
  let selectedSection=$state(0),layoutOpen=$state(false),confirmLayout=$state<SessionLayout>();
  const noteSections=$derived(session&&!app.playerView?sessionSections(page?.body??''):[]);
  const sectionIndex=$derived(Math.min(selectedSection,Math.max(0,noteSections.length-1)));
  const sessionSlice=$derived(activeLayout==='side'||activeLayout==='scene'?noteSections[sectionIndex]:undefined);
  const routes=$derived(noteSections.length?{titles:noteSections.map(s=>s.scene?s.title:''),go:goSection}:undefined);
  function goSection(index:number){
    selectedSection=index;
    if(sessionSlice)selectSessionSection(index);
    else if(noteSections[index]){
      const at=outline.find(h=>h.start===noteSections[index].from)?.body??noteSections[index].from;
      editor?.jump(at,barHeight+(root?.querySelector('.session-jump')?.clientHeight??0)+12);
    }
  }
  function moveScene(source:number,target:number){
    if(!page||locked)return;
    const a=outline.find(h=>h.start===noteSections[source]?.from);
    const b=outline.find(h=>h.start===noteSections[target]?.from);
    if(!a||!b)return;
    const edit=reorder(page.body,a,b);
    if(!edit)return;
    const order=noteSections.map((_,i)=>i);
    order.splice(target,0,...order.splice(source,1));
    selectedSection=order.indexOf(sectionIndex);
    page.body=page.body.slice(0,edit.from)+edit.insert+page.body.slice(edit.to);
    touch();
  }
  const references=$derived(activeLayout==='scene'?noteSections.filter(section=>section!==sessionSlice&&/^(?:secrets and clues|people(?: and places)?|key npcs)$/i.test(section.title)):[]);
  const sectionBody=()=>sessionSlice&&page?page.body.slice(sessionSlice.from,sessionSlice.to):page?.body??'';
  function addSessionSection(event:MouseEvent){
    showMenu(event,[
      {label:'New section',icon:'file-text',run:()=>createSection(false)},
      {label:'New scene',icon:'swords',run:()=>createSection(true)}
    ]);
  }
  async function createSection(scene:boolean){
    if(!page||locked)return;
    const id=page.id,world=app.worldPath;
    const title=await askName({kind:scene?'Scene':'Section',icon:scene?'swords':'file-text'});
    if(!title||!page||page.id!==id||world!==app.worldPath||locked)return;
    const edit=insertSessionSection(page.body,noteSections[sectionIndex]?.from,title,scene);
    page.body=edit.body;
    const index=sessionSections(edit.body).findIndex(section=>section.from===edit.from);
    if(index>=0)selectedSection=index;
    touch();
    await tick();
    editor?.focus(sessionSlice&&index>=0?edit.caret:edit.from+edit.caret);
  }
  function editSection(text:string){
    if(!page||!sessionSlice)return;
    const {from,to}=sessionSlice;
    const tail=page.body.slice(to);
    // Leave a boundary before the next heading even after deleting all cell text.
    const gap=tail&&!text.endsWith('\n')?'\n\n':'';
    page.body=page.body.slice(0,from)+text+gap+tail;
  }
  function chooseLayout(layout:SessionLayout){
    if(!page||layout===activeLayout){layoutOpen=false;return}
    if(completedSession(page.subtype,page.props.status)){
      confirmLayout=layout;return;
    }
    void applyLayout(layout);
  }
  async function applyLayout(layout:SessionLayout){
    confirmLayout=undefined;layoutOpen=false;
    if(!sessionSlice&&editor){
      const at=editor.visibleStart();
      const index=noteSections.findLastIndex(s=>s.from<=at);
      if(index>=0)selectedSection=index;
    }
    try{
      await app.setSetting(layoutKey,layout);
      await tick();
      if(noteSections.length)goSection(sectionIndex);
    }catch{app.notify('Could not save the session layout.','error')}
  }
  const reviewParty=$derived(session&&!app.playerView
    ?app.pages.filter(p=>p.type_id===ids.get('character')&&isPartyMember(p.subtype))
    :undefined);
  const partyNote=$derived(kind==='character' && isPartyMember(page?.subtype??''));
  const connected=$derived.by(()=>{
    if(!page)return [];
    const outgoing=new Map<string,string[]>();
    function record(title:string,key?:string){
      const ref=app.pageByTitle.get(title);
      if(!ref)return;
      const keys=outgoing.get(ref.id)??[];
      if(key)keys.push(key);
      outgoing.set(ref.id,keys);
    }
    for(const [key,value] of Object.entries(page.props)){
      if(!key.startsWith('_'))for(const title of extractLinks('',value))record(title,key);
    }
    for(const title of extractLinks(page.body,{}))record(title);
    return collectLinks(page,app.pageById,kinds,backlinks,relations,outgoing);
  });
  let creating=false;
  async function addLinked(key:string,subtype:string,field:string){
    if(!page||creating)return;
    const typeId=ids.get(key)??key;
    const target=app.typeById.get(typeId);
    if(!target)return app.notify('This note type is unavailable in this campaign.','error');
    if(!page.title.trim()||app.pages.some(p=>p.id!==id&&p.title.toLowerCase()===page!.title.trim().toLowerCase())){
      return app.notify('Give this page a unique title first.','error');
    }
    creating=true;
    try{
      await flush();
      if(!saved)return;
      const template=subtype?app.templatesFor(typeId).find(t=>t.subtype===subtype&&!t.custom):undefined;
      const props:Record<string,unknown>=template?templateProps(template):{};
      if(field!=='inside')props[field]=asLink(page.title.trim());
      const world=app.worldPath,base=await askName({kind:subtype||target.name,icon:target.icon,note:true});
      if(!base||world!==app.worldPath)return;
      let title=base;
      for(let i=2;app.pageByTitle.has(title.toLowerCase());i++)title=base+' '+i;
      const next=await app.savePage({type_id:typeId,title,subtype,props,
        parent_id:field==='inside'?id:null,body:template?.body??target.body_template});
      if(secondary)app.openPage(next.id);
      else app.openSplit(next.id);
    }catch{app.notify('Could not create the linked note.','error')}
    finally{creating=false}
  }

  // Changes from a community module or the Threads panel join what is being typed.
  $effect(()=>{
    const pid=id;
    app.editors.set(pid,async change=>{
      if(!page||page.id!==pid)throw Error('That note is still opening.');
      const before=page.title;
      if(change(page)===false)return;
      touch();
      await flush();
      if(page?.id===pid&&page.title!==before)settleName(true);
    });
    return ()=>{app.editors.delete(pid)};
  });

  $effect(() => beforeClosing(async()=>{settleName();await flush()}));

  $effect(() => {
    load(id);
    return () => {settleName();void flush()};
  });

  // Append from the Idea pad through the open editor so pending edits survive.
  $effect(() => {
    if (!secondary || page?.type_id !== 'notepad') return;
    const pad = page;
    app.splitPad = {
      id: pad.id,
      async append(text) {
        const snapshot = $state.snapshot(pad) as Page;
        snapshot.body += (snapshot.body ? '\n\n' : '') + text;
        clearTimeout(saveTimer);
        let result: Page;
        try { result = await app.savePage(snapshot); }
        catch (error) { if (!saved) touch(); throw error; }
        pad.body += (pad.body ? '\n\n' : '') + text;
        if (!saved) touch();
        return result;
      }
    };
    return () => { app.splitPad = null; };
  });

  function touch() {
    revision++;saved = false;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 600);
  }

  /** The name links to this note use. */
  let named='';
  /** The title is finished once you leave it. While it is being typed, links keep the old one. */
  function settleName(renamed=false){
    if(!page||locked&&!renamed)return;
    const target=page,from=named,to=target.title.trim();
    if(!to||to===from)return;
    if(to!==target.title){target.title=to;touch()}
    named=to;
    const ready=flush().then(done=>{
      if(!done&&page===target)named=from;
      return done;
    });
    if(from)void app.followRename(target.id,from,to,ready);
  }

  /** True once everything typed is saved. */
  async function flush():Promise<boolean> {
    clearTimeout(saveTimer);
    if (!page || saved) return true;
    if (!app.pageById.has(page.id) || app.deleting.has(page.id)) return false;
    const snapshot = $state.snapshot(page) as Page;
    if (!snapshot.title.trim()) snapshot.title = 'Untitled';
    const version=revision;
    try{
      await app.savePage(snapshot);
      if(version===revision)saved=true;
      return true;
    }catch{app.notify('Could not save the note. Press Ctrl + S to retry.','error');return false}
  }

  let heraldryFor=$state('');
  function picture(url:string){
    if(!page||locked)return;
    page.banner=url;
    delete page.props._heraldry;
    menu=false;
    touch();
  }
  const crest=$derived(page?.props._heraldry as {original?:string;design:Arms}|undefined);
  function heraldry(){menu=false;heraldryFor=id}
  async function useArms(arms:Arms,url:string){
    const target=page;
    heraldryFor='';
    if(!target||locked)return;
    try{
      let original=crest?.original??target.banner;
      if(api.backend==='sqlite'&&original.startsWith('data:image/')){
        const blob=await (await fetch(original)).blob();
        original=await api.addPicture(target.title+' original.'+blob.type.split('/')[1],blob);
      }
      if(!page||page!==target||locked)return;
      page.props._heraldry={design:arms,original};
      page.banner=url;
      touch();
      await flush();
    }catch{app.notify('Could not keep the original picture. The heraldry was not applied.','error')}
  }

  async function dropImage(e: DragEvent) {
    const file = e.dataTransfer?.files[0];
    if (!file || !page) return;
    e.preventDefault();
    if (!file.type.startsWith('image/')) return;
    const target = page;
    try {
      const url = await fileToDataUrl(file);
      if (target !== page) return;
      picture(url);
    } catch { app.notify('Could not read that image.', 'error'); }
  }

  async function exportPage() {
    menu = false;
    if (!page) return;
    const name = page.title.replace(/[\\/:*?"<>|]/g, '_') || 'Page';
    const { _gmBanner, _heraldry, ...properties } = page.props;
    const meta = JSON.stringify({ ...properties, title:page.title, type:type?.name, subtype:page.subtype }, null, 2);
    try {
      if (await api.exportMarkdown(name + '.md', '---\n' + meta + '\n---\n\n# ' + page.title + '\n\n' + page.body + '\n')) app.notify('Markdown exported.');
    } catch { app.notify('Could not export this page.', 'error'); }
  }

  function setCover(value: string | null) {
    if (!page) return;
    menu = false;
    if (value === null) delete page.props._gmBanner;
    else page.props._gmBanner = value;
    touch();
  }

  async function chooseCover() {
    menu = false;
    const target = page;
    const url = await pickImage(2400);
    if (url && page === target) setCover(url);
  }

  async function setBanner() {
    menu = false;
    const target = page;
    const url = await pickImage();
    if (url && page && page === target) {
      picture(url);
    }
  }

  async function togglePin() {
    if (!page) return;
    page.pinned = !page.pinned;
    saved = false;
    await flush();
  }

  // Bodies of pages embedded with ![[Title]], loaded as they're needed (two levels deep).
  let embeds = $state<Record<string, string>>({});
  $effect(() => {
    void page?.id;
    embeds = {};
  });
  $effect(() => {
    const body = page?.body ?? '';
    const want = (md: string) => embedTitles(md).filter((t) => app.pageByTitle.has(t.toLowerCase()) && !(t.toLowerCase() in untrack(() => embeds)));
    for (const t of want(body)) {
      api.getPage(app.pageByTitle.get(t.toLowerCase())!.id).then((p) => {
        embeds = { ...embeds, [t.toLowerCase()]: p?.body ?? '' };
        for (const n of want(p?.body ?? '')) api.getPage(app.pageByTitle.get(n.toLowerCase())!.id).then((q) => (embeds = { ...embeds, [n.toLowerCase()]: q?.body ?? '' }));
      });
    }
  });

  const renderBlock = (md: string) =>
    render(md, {
      resolve: (t) => app.pageByTitle.get(t.toLowerCase()),
      showSecrets: secrets,
      asset: (src) => app.asset(src),
      embed: (t) => embeds[t.toLowerCase()],
    });

  function openTitle(title: string, e: MouseEvent) {
    const target = app.pageByTitle.get(title.toLowerCase());
    if(locked&&!target)return app.notify('This note has not been created yet.');
    if (target && secondary) {
      if(e.ctrlKey||e.metaKey||e.shiftKey)app.openPage(target.id);
      else app.openSplit(target.id);
    }
    else if (target && (e.ctrlKey || e.metaKey || e.shiftKey)) app.openSplit(target.id);
    else app.openTitle(title);
  }

  function propText(v: unknown): string {
    if (Array.isArray(v)) return v.map((x) => linkTitle(String(x))).join(', ');
    if (v === true || v === 'true') return 'Yes';
    return v == null ? '' : linkTitle(String(v));
  }

  const rawFields=$derived(page?allFields(page,type):[]);
  const fields=$derived(rawFields.filter(f=>isWorldFact(f.key,page?.type_id)));
  const filled = $derived(page ? fields.filter((f) => hasValue(page!.props[f.key])) : []);

  const template=$derived(page&&app.templatesFor(page.type_id,true).find(t=>t.subtype===page?.subtype&&!t.custom));
  const telling=$derived(fields.filter(f=>f.key===editingFact||!saysNothing(f,page!,kind)));
  const quick=$derived(referenceRows(telling.filter(f=>f.origin!=='extra'),page?.type_id??'',template?.fields));
  const other=$derived(telling.filter(f=>!quick.includes(f)&&(filled.includes(f)||f.key===editingFact)));
  let editingFact=$state('');
  let editor=$state<LiveEditor>();
  const outline=$derived(headings(page?.body??''));
  let tplName = $state<string | null>(null);
  let tplKeep = $state(false);
  async function saveAsTemplate() {
    if (!page || !tplName?.trim()) return;
    await flush();
    await app.saveTemplate($state.snapshot(page) as Page, tplName.trim(), tplKeep);
    tplName = null;
    menu = false;
  }

  async function addProperty(f: Field, toType: boolean) {
    if (!page) return;
    if (toType && type) {
      await api.saveType({ ...$state.snapshot(type), fields: [...type.fields, f] });
      await app.refresh();
    } else {
      page.props._fields = [...pageFields(page).filter((old) => old.key !== f.key), { ...f, own: true }];
    }
    if (page.props[f.key] === undefined) page.props[f.key] = f.kind === 'links' || f.kind === 'list' ? [] : f.kind === 'checkbox' ? false : '';
    showProps = true;
    touch();
  }

  function removeProperty(key: string) {
    if (!page) return;
    page.props._fields = pageFields(page).filter((f) => f.key !== key);
    delete page.props[key];
    touch();
  }

  // "Inside" sets the parent page (for example a shop inside a city).
  let parentLink = $state('');
  $effect(() => {
    const pid = page?.parent_id;
    parentLink = pid && app.pageById.get(pid) ? `[[${app.pageById.get(pid)!.title}]]` : '';
  });
  function setParent() {
    if (!page) return;
    const t = linkTitle(parentLink ?? '');
    const target = t ? app.pageByTitle.get(t.toLowerCase()) : undefined;
    page.parent_id = target && target.id !== page.id ? target.id : null;
    touch();
  }
  const parent = $derived(page?.parent_id ? app.pageById.get(page.parent_id) : undefined);

  function openBeside() {
    if (app.split) return app.joinPanes();
    const prev = [...app.history].reverse().find((v) => v.name === 'page' && v.id !== id);
    const other = prev && prev.name === 'page' ? prev.id : app.recent.find((p) => p.id !== id)?.id;
    if (other) app.openSplit(other);
    else app.notify('Ctrl click a page in the sidebar to open it beside this one.');
  }

  let locked=$state(untrack(()=>app.lockedTabs.has(id)));
  let root=$state<HTMLDivElement>();
  const shortcut=navigator.platform.includes('Mac')?'⌘ + E':'Ctrl + E';

  async function remove(){
    await flush();
    if(saved&&page?.id===id)await app.deletePage(id);
  }

  function toggleLock(){
    settleName();
    locked=!locked;
    if(locked){
      app.lockedTabs.add(id);
      menu=false;
      showProps=false;
      editingFact='';
      void flush();
    }else app.lockedTabs.delete(id);
  }

  /** For the page itself: its usual menu, with the lock on top. */
  function noteMenu(){
    const [head,...rest]=pageMenu(id,locked,false);
    if(!head)return [];
    // It is open already.
    return [head,{label:locked?'Unlock to edit':'Lock for reading',icon:locked?'lock-open':'lock',hint:shortcut,run:toggleLock},{sep:true},...rest.filter(i=>i.label!=='Open'&&!(popped&&i.label==='Open in its own window'))];
  }

  // Right-click any picture in the text, in both the reader and the editor.
  function pictureMenu(e:MouseEvent){
    const img=(e.target as Element).closest?.<HTMLImageElement>('img.cm-img,img.embed-img');
    const items=img?tvPicture(img.src):[];
    if(items.length)showMenu(e,items);
  }
  function infoboxMenu(e:MouseEvent){
    const items=tvPicture(image,page?.title);
    if(items.length)showMenu(e,items);
  }

  function onKey(e: KeyboardEvent) {
    if(root?.closest('[hidden]'))return;
    if ((e.ctrlKey||e.metaKey)&&['e','f'].includes(e.key.toLowerCase())&&!e.shiftKey&&!e.altKey
      &&!e.defaultPrevented&&!e.isComposing&&!app.playerView&&!app.paletteOpen&&!app.gallery
      &&(root?.contains(e.target as Node)||(!secondary && e.target===document.body))){
      e.preventDefault();
      if(!e.repeat){
        menu=false;
        if(e.key.toLowerCase()==='f')void finder?.show();
        else toggleLock();
      }
      return;
    }
    if (!!(e.target as Element)?.closest?.('.split-pane')!==secondary) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      flush();
    }
  }
  /** The main window doesn't hear keys pressed in a note's own window. */
  function ownKeys(el:HTMLElement){
    const doc=el.ownerDocument;
    doc.addEventListener('keydown',onKey);
    return ()=>doc.removeEventListener('keydown',onKey);
  }
  const connections = $derived(connected.length);

  // The original picture belongs to the infobox. A banner is optional and independent.
  const cover = $derived(typeof page?.props._gmBanner === 'string' ? page.props._gmBanner : undefined);
  const showCover = $derived(cover === undefined ? app.paintings : !!cover);
  const image = $derived(page?.banner ? app.asset(page.banner) : '');

  function grow(el: HTMLTextAreaElement) {
    const fit = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    el.addEventListener('input', fit);
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return { destroy: () => (el.removeEventListener('input', fit), ro.disconnect()) };
  }

  function valueParts(v: unknown): { text: string; link: boolean }[] {
    const items = Array.isArray(v) ? v : [v];
    return items
      .filter((x) => x != null && String(x).trim() !== '')
      .map((x) => {
        const s = String(x).trim();
        const link = /^\[\[.*\]\]$/.test(s);
        return { text: link ? linkTitle(s) : s === 'true' ? 'Yes' : s === 'false' ? 'No' : s, link };
      });
  }
</script>

<svelte:window onkeydown={popped?undefined:onKey} />

{#if page&&kind==='faction'&&!locked&&heraldryFor===id}
  <Heraldry name={page.title} initial={crest?.design} replacing={!!image&&!crest} save={useArms} close={()=>heraldryFor=''}/>
{/if}
{#snippet actions()}
  {#if page}
      {#if popped}<PaneButton id={noteKey(id)} label="note"/>
      {:else if secondary}
        <button class="ib" title="Open here in the main view" onclick={() => app.moveTab(page!.id,'main')}><Icon name="arrow-left" size={15} /></button>
        <button class="ib" title="Close split view" onclick={() => app.joinPanes()}><Icon name="x" size={15} /></button>
      {/if}
      <button class="ib" disabled={locked} class:on={page.pinned} title={page.pinned ? 'Unpin' : 'Pin to sidebar'} onclick={togglePin}><Icon name="pin" size={15} /></button>
      <div class="more">
        <button class="ib" title="More" aria-expanded={menu} onclick={() => (menu = !menu)}><Icon name="ellipsis" size={15} /></button>
        {#if menu}
          <div class="menu">
            {#if session}
              {#if !locked}<button onclick={()=>sessionPanel(false)}><Icon name="sliders-horizontal" size={14}/>{showProps?'Hide session details':'Session details'}</button>{/if}
              {#if !app.playerView}<button onclick={()=>sessionPanel(true)}><Icon name="swords" size={14}/>{sessionTools?'Hide session tools':'Scenes and encounters'}</button>{/if}
            {:else}
              <button onclick={toggleProperties}><Icon name="panel-right" size={14}/>{hideProperties?'View properties':'Hide properties'}</button>
            {/if}
            {#if !popped&&!secondary}
              <button onclick={()=>{menu=false;openBeside()}}><Icon name="columns-2" size={14}/>{app.split?'Close split view':'Split view'}</button>
            {/if}
            {#if !locked}
            <button onclick={async()=>{menu=false;await flush();if(saved)app.noteHistory={page:id}}}><Icon name="history" size={14}/>Version history</button>
            <button onclick={exportPage}><Icon name="file-text" size={14} />Export Markdown</button>
            <button onclick={chooseCover}><Icon name="image" size={14} />{showCover ? "Change banner" : "Add banner"}</button>
            {#if showCover}<button onclick={() => setCover("")}><Icon name="x" size={14} />Hide banner</button>{/if}
            {#if cover !== undefined && app.paintings}<button onclick={() => setCover(null)}><Icon name="image" size={14} />Restore painting</button>{/if}
            {#if kind==='faction'}
              <button onclick={heraldry}><Icon name="shield" size={14}/>{crest?'Edit heraldry':'Create heraldry'}</button>
              {#if crest?.original}<button onclick={()=>picture(crest!.original!)}>Restore previous picture</button>{/if}
            {/if}
            <button onclick={setBanner}><Icon name="image" size={14} />{page.banner ? 'Change picture' : 'Add picture'}</button>
            {#if page.banner}<button onclick={() => picture('')}><Icon name="x" size={14} />Remove picture</button>{/if}
            {#if tplName === null}
              <button onclick={() => (tplName = page!.title)}><Icon name="layers" size={14} />Save as template</button>
            {:else}
              <div class="tpl">
                <input class="input" bind:value={tplName} aria-label="Template name" />
                <label class="keep"><input type="checkbox" bind:checked={tplKeep} /> Keep what I've written</label>
                <button class="btn small primary" onclick={saveAsTemplate}>Save template</button>
              </div>
            {/if}
            {#if confirmDelete}
              <button class="danger" onclick={remove}><Icon name="trash-2" size={14} />Confirm deletion of "{page.title}"</button>
            {:else}
              <button class="danger" onclick={() => {if(app.prefs.confirmDelete)confirmDelete=true;else void remove()}}><Icon name="trash-2" size={14} />Delete page</button>
            {/if}
            {/if}
          </div>
        {/if}
      </div>
  {/if}
{/snippet}

{#if page}
  <div class="pg" style:--bar-height={barHeight+'px'} class:session bind:this={root} class:paired={secondary||!!app.split&&app.view.name==='page'&&app.view.id!==app.split} role="region" aria-label="Page" {@attach popped&&ownKeys} oncontextmenucapture={pictureMenu} oncontextmenu={e=>pointMenu(e,noteMenu,false)} ondragover={(e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }} ondrop={e=>locked?e.preventDefault():dropImage(e)}>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <header class="crumbs" bind:offsetHeight={barHeight}>
      <button class="crumb" onclick={() => app.go({ name: 'type', id: page!.type_id, subtype: partyNote ? 'Party member' : undefined })}>
        <span style:color="var(--accent)"><Icon name={partyNote ? app.categoryById.get('_party')?.icon ?? 'users' : type?.icon ?? 'file-text'} size={13} /></span>{partyNote ? app.categoryName('', true) : type?.plural ?? 'Pages'}
      </button>
      {#if parent}<span class="sep">/</span><button class="crumb" onclick={()=>{
        app.go({name:'page',id:parent.id});
      }}>{parent.title}</button>{/if}
      <span class="sep">/</span><span class="here">{page.title || 'Untitled'}</span>
      <span class="grow"></span>
      <NoteFinder bind:this={finder} body={page.body} {outline} go={jumpToText}/>
      {#if session&&!app.playerView}
        {#if activeLayout==='side'&&sessionSlice}
          {@const label=listHidden?'Show section list':'Hide section list'}
          <button class="ib" title={label} aria-label={label} aria-expanded={!listHidden} onclick={()=>listHidden=!listHidden}><Icon name="panel-left" size={16}/></button>
        {/if}
        <div class="session-layout">
          <button class="switch-view" aria-expanded={layoutOpen} onclick={()=>{layoutOpen=!layoutOpen;confirmLayout=undefined}}><Icon name="columns-2" size={15}/>Layout</button>
          {#if layoutOpen}
            <div class="layout-options">
              {#if confirmLayout}
                <p>Change the layout for this completed session?</p>
                <button class="btn small" onclick={()=>confirmLayout=undefined}>Cancel</button>
                <button class="btn small primary" onclick={()=>applyLayout(confirmLayout!)}>Change layout</button>
              {:else}
                {#each sessionLayouts as [value,label]}
                  <button aria-pressed={activeLayout===value} onclick={()=>chooseLayout(value)}>{label}</button>
                {/each}
              {/if}
            </div>
          {/if}
        </div>
      {/if}
      <button class="switch-view" class:on={locked} aria-pressed={locked} aria-keyshortcuts="Control+E Meta+E" title={(locked?'Unlock note':'Lock note')+' ('+shortcut+')'} onclick={toggleLock}>
        <Icon name={locked?'lock':'lock-open'} size={15}/>{locked?'Unlock':'Lock'}
      </button>
      {@render actions()}
    </header>

    <header class="note-heading" class:illustrated={showCover}>
      {#if showCover}<Painting scope={'note.'+page.id} change={setCover} {locked} painting={galleries[page.type_id] || "empire-arcadia"} custom={cover || ""} />{/if}
      <div class="note-width">
        <div class="chapter"><Icon name={type?.icon ?? 'file-text'} size={14}/>{type?.name ?? 'Page'}{#if visibleSubtype}<span>◇</span>{visibleSubtype}{/if}</div>
        <input class="title" readonly={locked} bind:value={page.title} oninput={touch} onchange={()=>settleName()} placeholder="Untitled" aria-label="Title" />
      </div>
    </header>

    <div class="wiki note-width">
      {#if !session||showProps||page.summary}
      <div class="art-head">
        {#if !session}
        <div class="tabs" role="tablist" aria-label="Page sections">
          <button role="tab" aria-selected={tab === 'page'} class:on={tab === 'page'} onclick={() => (tab = 'page')}>Page</button>
          <button role="tab" aria-selected={tab === 'links'} class:on={tab === 'links'} onclick={() => (tab = 'links')}>Connections{#if connections}<span class="n">{connections}</span>{/if}</button>
          <span class="grow"></span>
          {#if parent}<span class="from">In {parent.title}</span>{/if}
        </div>
        {/if}
        <textarea class="summary" readonly={locked} rows="1" use:grow bind:value={page.summary} oninput={touch} placeholder="Add a one-line summary" aria-label="Summary"></textarea>
      </div>

      {/if}
      <div class="art-body" class:writing={session||hideProperties}>
        <article class="doc">
          {#if ['creature','item','character'].includes(kind)&&!partyNote&&!app.playerView&&tab==='page'}
            {#key page.id}<NoteReference id={page.id} title={page.title} subtype={page.subtype} {kind} choose={!locked}/>{/key}
          {/if}
          {#if stock&&!app.playerView&&tab==='page'}
            <ShopReference id={stock.id}/>
          {/if}
          {#if session&&sessionTools&&!app.playerView}
            <section class="session-tools">
              <div class="props-head">Scenes and encounters
                <button class="btn small" onclick={()=>sessionTools=false}>Done</button>
              </div>
              {#key page.id}
                <SceneRow home={page.parent_id??page.id} id={page.id} open={async to=>{settleName();if(await flush()){if(secondary)app.openSplit(to);else app.openPage(to)}}}/>
                {#if app.moduleOn('scenes')}<SessionScenes pageId={page.id} {locked}/>{/if}
                <SessionEncounters pageId={page.id} reading={locked}/>
              {/key}
            </section>
          {/if}
          {#if (session||!hideProperties) && showProps && !locked}
            <section class="props">
              <div class="props-head">
                <span>{session?'Session details':'Properties'}</span>
                <button class="btn small" onclick={() => (showProps = false)}><Icon name="check" size={13} /> Done</button>
              </div>
              {#if type && (noteKinds(type,kind).length || visibleSubtype)}
                <label class="prow">
                  <span class="plabel">Kind</span>
                  <select class="input" bind:value={page.subtype} onchange={touch} aria-label="Subtype">
                    <option value="">{type.name}</option>
                    {#if page.subtype && !noteKinds(type,kind).includes(page.subtype)}<option value={page.subtype}>{page.subtype}</option>{/if}
                    {#each noteKinds(type,kind) as s}<option value={s}>{s}</option>{/each}
                  </select>
                </label>
              {/if}
              <label class="prow">
                <span class="plabel">Inside</span>
                <LinkInput bind:value={parentLink} onchange={setParent} placeholder="Parent page (optional)" />
              </label>
              {#each fields as f (f.key)}
                <div class="prow">
                  <span class="plabel">
                    {f.label}
                    {#if f.origin !== 'type'}<button class="rm" title="Remove this property" onclick={() => removeProperty(f.key)}><Icon name="x" size={11} /></button>{/if}
                  </span>
                  <PropInput field={f} bind:value={page.props[f.key]} onchange={touch} />
                </div>
              {/each}
              <AddProperty {type} taken={new Set(rawFields.map((f) => f.key))} onadd={addProperty} />
            </section>
          {/if}

          <div hidden={tab!=='page'}>
            {#key page.id}
              {#key secrets}
                {#if sessionSlice}
                  {#snippet selectedBody()}
                    {#key sectionIndex}
                      <LiveEditor {routes} pageId={id} {locked} {reviewParty} bind:this={editor} bind:value={sectionBody,editSection} oninput={touch} {renderBlock} onopen={openTitle}/>
                    {/key}
                  {/snippet}
                  {#snippet referenceRail()}
                    {#each references as ref}
                      {@const raw=page?.body.slice(ref.from,ref.to)??''}
                      {@const checks=/secrets and clues/i.test(ref.title)?[...raw.matchAll(/^([ \t]*- \[)([ xX])\][ \t]*(.*)$/gm)]:[]}
                      <details open class="session-reference">
                        <summary>{ref.title}{#if checks.length}<small>{checks.filter(m=>m[2]!==' ').length} of {checks.length} found</small>{/if}</summary>
                        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
                        <div class="prose" onclick={referenceClick}>
                          {#if checks.length}
                            {#each checks as check}
                              <div class="session-clue">
                                <input type="checkbox" aria-label={check[3]} checked={check[2]!==' '} disabled={locked} onchange={()=>toggleClue(ref.from,check)}/>
                                <div>{@html renderBlock(check[3])}</div>
                              </div>
                            {/each}
                          {:else}{@html renderBlock(raw.slice(raw.indexOf('\n')+1))}{/if}
                        </div>
                        <button class="reference-open" onclick={()=>selectSessionSection(noteSections.indexOf(ref))}>Open section</button>
                      </details>
                    {/each}
                  {/snippet}
                  <SessionNavigation {listHidden} move={locked?undefined:moveScene} sections={noteSections} current={sectionIndex} select={selectSessionSection} add={locked?undefined:addSessionSection} side={activeLayout==='side'} main={selectedBody} reference={references.length?referenceRail:undefined}/>
                {:else}
                  {#if session&&!app.playerView}
                    <nav class="session-jump">
                      {#if noteSections.length}
                        <select class="input" aria-label="Jump to section" value="" onchange={e=>{goSection(Number(e.currentTarget.value));e.currentTarget.value=''}}>
                          <option value="" disabled>Jump to section</option>
                          {#each noteSections as s,i}<option value={i}>{s.title}</option>{/each}
                        </select>
                        {#if activeLayout==='fold'}
                          <button class="btn small" onclick={()=>editor?.foldSession([])}>Expand all</button>
                          <button class="btn small" onclick={()=>editor?.foldSession(noteSections.map(s=>s.from))}>Fold all</button>
                        {/if}
                      {/if}
                      {#if !locked}<button class="btn small" onclick={addSessionSection}><Icon name="plus" size={14}/>Add section</button>{/if}
                    </nav>
                  {/if}
                  {#key activeLayout}
                    <LiveEditor {routes} initialFolds={activeLayout==='fold'&&noteSections.length?{starts:noteSections.map(s=>s.from),keep:noteSections[sectionIndex].from}:undefined} pageId={page.id} {locked} {reviewParty} bind:this={editor} bind:value={page.body} oninput={touch} {renderBlock} onopen={openTitle}/>
                  {/key}
                {/if}
              {/key}
            {/key}
          </div>
          {#if !session&&tab==='links'}
            <div class="links">
              <ConnectedNotes {locked} jump={jumpToText} local={settlement&&!app.playerView?{page,maps:app.moduleOn('cartography')?[...linkedMaps,...atlas]:[]}:undefined} {kind} pageId={page.id} {relations} links={connected} create={addLinked} {secondary}/>
              {#if !locked}
              <Relations pageId={page.id} bind:relations />
              <UnlinkedMentions {page} onchange={(b) => ((page!.body = b), (saved = false), flush())} />
              {/if}
            </div>
          {/if}
        </article>

        {#if !session}
        <aside class="side">
          {#if !hideProperties}
          <!-- The infobox: picture and facts at a glance, like a wiki article. -->
          <button class="reveal" aria-expanded={referenceOpen} onclick={()=>referenceOpen=!referenceOpen}><Icon name={type?.icon??'book-open'} size={15}/>{visibleSubtype||type?.name} · {referenceOpen?'Hide':'Show'} infobox<Icon name={referenceOpen?'chevron-down':'chevron-right'} size={15}/></button>
          <section class="infobox" class:arms={kind==='faction'} class:referenceOpen aria-label="Infobox">
            <FactHeading icon={template?.icon||type?.icon||'book-open'} title={visibleSubtype||type?.name||'Note'}/>
            {#if locked}
              {#if image}<div class="ib-img" role="presentation" oncontextmenu={infoboxMenu}><img src={image} alt={page.title} style:object-position={kind==='character'?'50% 25%':'center'} /></div>{/if}
            {:else}
            <button class="ib-img" class:bare={!image} class:overImage title={image?'Change picture':'Add a picture'} onclick={setBanner}
              ondragover={e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();overImage=true}}}
              ondragleave={()=>overImage=false} ondrop={e=>{overImage=false;e.stopPropagation();void dropImage(e)}}
              oncontextmenu={(e) => showMenu(e, [...tvPicture(image,page!.title),...(crest?.original?[{label:'Restore previous picture',icon:'rotate-ccw',run:()=>picture(crest!.original!)}]:[]),{ label: 'Change picture', icon: 'image', run: setBanner }, ...(image?[{ label: 'Remove picture', icon: 'x', danger: true, run: () => picture('') }]:[])])}>
              {#if image}<img src={image} alt={page.title} draggable="false" style:object-position={page.type_id==='character'?'50% 25%':'center'}/>
              {:else}
                <span class="drop"><Icon name="image-plus" size={17}/>Add a picture</span>
              {/if}
            </button>
            {#if kind==='faction'}<button class="ib-edit" onclick={heraldry}><Icon name="shield" size={14}/>{crest?'Edit heraldry':'Create heraldry'}</button>{/if}
            {/if}
            <div class="facts">
              {#each currencies as c}
                <button class="on-map" title="Open currency converter" onclick={()=>{toolkit.currencyTarget=c.id;showTool('Currency')}}><Icon name="coins" size={15}/><span>{c.name}</span><Icon name="chevron-right" size={14}/></button>
              {/each}
            {#if app.moduleOn('cartography')&&(!settlement||tab==='page')}
              {#each linkedMaps as m}
                <button class="on-map" title="Open linked map" onclick={()=>app.go({name:'map',id:m.id})}><Icon name="map" size={15}/><span>{m.name}</span><Icon name="chevron-right" size={14}/></button>
              {/each}
            {#each atlas as m,i}
              <button class="on-map" onclick={()=>app.go({name:'map',id:m.id,pin:m.pin})}><Icon name="map-pin" size={15}/><span>{m.name}{#if atlas.some((v,j)=>j!==i&&v.id===m.id)} · {atlas.slice(0,i+1).filter(v=>v.id===m.id).length}{/if}</span><Icon name="chevron-right" size={14}/></button>
            {/each}
            {/if}
            {#if app.moduleOn('cartography')&&!locked&&!findingPins&&(page.type_id==='location'||type?.name.toLowerCase()==='location')}
              <button class="on-map" onclick={async()=>{const place=page!.id;await flush();if(saved)app.go({name:'maps',place})}}>
                <Icon name="map" size={15}/><span>{atlas.length?'Pin on another map':'Place on map'}</span><Icon name="plus" size={14}/>
              </button>
            {/if}
            <table>
              <tbody>
                {#snippet editFact(f:Field)}
                  <tr class="editing"><td colspan="2">
                    <div><strong>{f.label}</strong>
                      <button onclick={()=>editingFact=''}><Icon name="check" size={13}/>Done</button>
                    </div>
                    <PropInput field={f} bind:value={page!.props[f.key]} onchange={touch}/>
                  </td></tr>
                {/snippet}
                {#snippet labelFor(f:Field)}
                  <button class="fact-edit" title={'Edit '+f.label} aria-label={'Edit '+f.label} onclick={()=>editingFact=f.key}>{f.label}<Icon name="pencil" size={11}/></button>
                {/snippet}
                {#each locked?[]:quick as f (f.key)}
                  {#if editingFact===f.key}{@render editFact(f)}{:else}
                  <tr class="fast">
                    <th>{#if f.kind==='link'&&page.props[f.key]}{@render labelFor(f)}{:else}{f.label}{/if}</th>
                    <td>
                      {#if f.kind==='link'}
                        {@const label=propText(page.props[f.key])}
                        {#if label}
                          <button class="plink" onclick={e=>openTitle(label,e)}>{label}</button>
                        {:else}
                          <LinkInput bind:value={page.props[f.key] as string} typeId={f.ref} placeholder="Link {f.label.toLowerCase()}" onchange={touch}/>
                        {/if}
                      {:else if f.kind==='select'}
                        <select aria-label={f.label} value={page.props[f.key]??''} onchange={e=>{page!.props[f.key]=e.currentTarget.value;touch()}}>
                          <option value="">Choose…</option>
                          {#each f.options??[] as v}<option>{v}</option>{/each}
                          {#if page.props[f.key]&&!(f.options??[]).includes(String(page.props[f.key]))}<option>{page.props[f.key]}</option>{/if}
                        </select>
                      {:else}
                        <input aria-label={f.label} placeholder="Add {f.label.toLowerCase()}" type={f.kind==='number'?'number':'text'} value={page.props[f.key]??''}
                          oninput={e=>{const v=e.currentTarget.value;page!.props[f.key]=v&&f.kind==='number'?Number(v):v;touch()}}/>
                      {/if}
                    </td>
                  </tr>
                  {/if}
                {/each}
                {#if parent}
                  <tr>
                    <th>Inside</th>
                    <td><button class="plink" onclick={(e) => openTitle(parent.title, e)} oncontextmenu={(e) => showMenu(e, pageMenu(parent.id))}>{parent.title}</button></td>
                  </tr>
                {/if}
                {#each locked?[...quick,...other]:other as f (f.key)}
                  {@const v = page.props[f.key]}
                  {#if !locked&&editingFact===f.key}{@render editFact(f)}{:else}
                  <tr>
                    <th title={f.key}>{#if locked}{f.label}{:else}{@render labelFor(f)}{/if}</th>
                    <td>
                      {#if locked&&!hasValue(v)}—
                      {:else if f.kind === 'gamedate' && fmtStored(app.calendar, v)}
                        {fmtStored(app.calendar, v)}
                      {:else}
                        {@const parts=valueParts(v)}
                        {#snippet values()}
                          {#each parts as part, i}
                          {#if part.link}
                            <button class="plink" data-title={part.text} class:missing={!app.pageByTitle.has(part.text.toLowerCase())} onclick={(e) => openTitle(part.text, e)} oncontextmenu={(e) => showMenu(e, linkMenu(part.text,false))}>{part.text}</button>
                          {:else}
                            <span>{part.text}</span>
                          {/if}{#if i < parts.length - 1}<span class="comma">, </span>{/if}
                        {/each}
                        {/snippet}
                        {#if parts.length>4}
                          <details class="many-values">
                            <summary>{parts.length} entries</summary>
                            <div>{@render values()}</div>
                          </details>
                        {:else}
                          {@render values()}
                        {/if}
                      {/if}
                    </td>
                  </tr>
                  {/if}
                {/each}
              </tbody>
            </table>
            {#if !locked}<button class="ib-edit" onclick={() => (showProps = !showProps)}><Icon name={showProps ? 'check' : 'plus'} size={12} />{showProps ? 'Done editing' : 'All properties'}</button>{/if}
            </div>
          </section>

          {/if}
          {#if outline.length && tab === 'page' && !secondary}
            {#snippet links()}
              <nav class="outline" aria-label="Contents">
              {#if !hideProperties}<span class="ol-head">Contents</span>{/if}
              {#each outline as h,i}
                <button class:sub={h.level > 2} onclick={() => editor?.jump(h.start)}><small>{String(i+1).padStart(2,'0')}</small>{h.text}</button>
              {/each}
            </nav>
            {/snippet}
            {#if hideProperties}
              <details class="inline-contents"><summary>Contents</summary>{@render links()}</details>
            {:else}
              {@render links()}
            {/if}
          {/if}
        </aside>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .pg {
    min-height: 100%;
    background: var(--bg-note);
    container-type: inline-size;
  }
  .crumbs {
    position: sticky;
    top: 0;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 4px;
    padding:6px clamp(12px,2cqw,28px);
    font-size: 13px;
    color: var(--ink-3);
    background: var(--bg-note);
  }
  .crumb {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 6px;
    border-radius: var(--radius-sm);
    color: var(--ink-3);
  }
  .crumb:hover {
    color: var(--ink);
    background: var(--glass-soft);
  }
  .sep {
    color: var(--ink-4);
  }
  .here {
    color: var(--ink-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 30ch;
  }
  .grow {
    flex: 1;
  }
  .ib {
    width: 30px;
    height: 30px;
    display: grid;
    place-items: center;
    border-radius: var(--radius-sm);
    color: var(--ink-3);
  }
  .ib:hover {
    color: var(--ink);
    background: var(--glass-soft);
  }
  .ib.on {
    color: var(--accent);
  }
  .more {
    position: relative;
  }
  .menu {
    position: absolute;
    right: 0;
    top: 34px;
    z-index: 20;
    min-width: 230px;
    max-height: min(70cqh, 640px);
    overflow-y: auto;
    padding: 6px;
    background: var(--bg-raised);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
  }
  .menu > button {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    color: var(--ink-2);
    text-align: left;
    font-size: 13.5px;
  }
  .menu > button:hover {
    background: var(--glass-soft);
    color: var(--ink);
  }
  .menu .danger:hover {
    color: var(--danger);
  }
  .tpl {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px 8px;
  }
  .keep {
    font-size: 12.5px;
    color: var(--ink-3);
    display: flex;
    gap: 6px;
    align-items: center;
  }
  /* The painting fills its pane. The title and body share the reading column. */
  .note-width {
    width: 100%;
    max-width: calc(var(--text-width) + var(--box-width) + 120px);
    margin: 0 auto;
    padding-inline: 40px;
  }
  .wiki { padding-bottom:72px;scroll-margin-top:54px }
  .session-jump{display:flex;align-items:center;gap:8px;flex-wrap:wrap;position:sticky;top:var(--bar-height);z-index:4;background:var(--bg-note);padding:8px 0;border-bottom:1px solid var(--line)}
  .session-jump select{max-width:min(260px,100%);margin-right:auto}
  .session-layout{position:relative}
  .layout-options{position:absolute;right:0;top:calc(100% + 4px);z-index:15;width:245px;padding:8px;background:var(--bg-raised);border:1px solid var(--line-strong);box-shadow:var(--shadow)}
  .layout-options button[aria-pressed]{display:block;text-align:left;width:100%;padding:8px 10px}
  .layout-options button[aria-pressed=true],.layout-options button[aria-pressed]:hover{background:var(--accent-soft);color:var(--accent)}
  .layout-options p{margin:0 0 8px;color:var(--ink)}
  .session-reference{margin-bottom:16px}
  .session-reference summary{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px;cursor:pointer;border-bottom:1px solid var(--line);padding:0 0 6px;font:600 17px var(--font-display)}
  .session-reference small{margin-left:auto;font:12px var(--font-ui);color:var(--ink-2)}
  .session-reference .prose{padding-top:4px;font:13px/1.45 var(--font-ui);overflow-wrap:anywhere}
  .session-clue{display:flex;align-items:start;gap:9px;padding:6px 0;border-bottom:1px solid var(--line)}
  .session-clue input{margin:4px 0 0}
  .session-clue :global(p){margin:0}
  .reference-open{color:var(--accent);font-size:12px;padding:4px 0}
  .session .note-width{max-width:none;padding-inline:clamp(18px,2.25cqw,40px)}
  .session .art-body{display:block}
  .session-tools{padding:14px 16px;border:1px solid var(--line);background:var(--bg-raised);margin:12px 0}
  .session .wiki{padding-top:10px}
  .note-heading:not(.illustrated) { padding-top:4px }
  .illustrated {
    position:relative;
    isolation:isolate;
    display:flex;
    flex-direction:column;
    justify-content:flex-end;
    min-height:var(--banner-height,clamp(128px,15cqw,240px));
    padding-block:14px 17px;
    margin-bottom:8px;
  }
  .illustrated .chapter { color:var(--art-accent)!important; }
  .illustrated .title, .illustrated .title::placeholder { color:var(--on-art); text-shadow:0 1px 5px #21130b9e; }
  .art-head {
    margin-bottom: 10px;
  }
  .chapter { color:var(--accent); display:flex; align-items:center; gap:9px; font:600 10px/1.4 var(--font-ui); text-transform:uppercase; letter-spacing:.15em; margin-bottom:5px; }
  .chapter span { font-size:12px; }
  .title {
    width: 100%;
    background: none;
    border: 0;
    outline: none;
    padding: 0 0 4px;
    font-family: var(--font-display);
    font-weight: 500;
    letter-spacing:-.025em;
    font-size: 36px;
    line-height: 1.15;
    color: var(--h1);
  }
  .title::placeholder {
    color: var(--ink-4);
  }
  .summary {
    width: 100%;
    background: none;
    border: 0;
    outline: none;
    resize: none;
    overflow: hidden;
    line-height: 1.45;
    padding: 7px 0 0;
    font:italic 16px/1.45 var(--font-display);
    color: var(--ink-3);
  }
  .summary::placeholder {
    color: var(--ink-4);
  }
  .art-body {
    display: grid;
    --box-column:min(var(--box-width),40%);
    grid-template-columns: minmax(0,1fr) var(--box-column);
    gap: 40px;
    align-items: start;
  }
  .art-body.writing { grid-template-columns:minmax(0,1fr); gap:0 }
  .writing .doc { --text-width:100%; max-width:none }
  .writing .side { grid-row:1 }
  .inline-contents { margin-bottom:12px;font-size:13px;color:var(--ink-2) }
  .inline-contents summary { cursor:pointer }
  .inline-contents .outline { display:flex;margin-top:8px }
  .doc {
    min-width: 0;
    max-width: var(--text-width);
  }
  .plink {
    color: var(--link);
    text-align: left;
  }
  .plink:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .plink.missing {
    color: var(--danger);
    opacity: 0.85;
  }
  .props {
    display: grid;
    gap: 10px;
    padding: 16px;
    margin: -6px 0 20px;
    background: var(--bg-raised);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .prow {
    display: grid;
    grid-template-columns: 130px minmax(0, 1fr);
    align-items: center;
    gap: 12px;
  }
  .plabel {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    color: var(--ink-3);
  }
  .rm {
    color: var(--ink-4);
  }
  .rm:hover {
    color: var(--danger);
  }
  /* Tabs sit on the title rule, like a wiki's Article / Talk. */
  .tabs {
    display: flex;
    align-items: flex-end;
    gap: 18px;
    border-bottom: 1px solid var(--line-strong);
  }
  @container (max-width: 620px) { .tabs .from { display: none; } }
  .tabs button {
    padding: 4px 0 7px;
    margin-bottom: -1px;
    border-bottom: 2px solid transparent;
    color: var(--ink-2);
    font-size: 13.5px;
  }
  .tabs button.on {
    color: var(--ink);
    border-bottom-color: var(--accent);
  }
  .from {
    padding-bottom: 7px;
    font-size: 12.5px;
    color: var(--ink-4);
  }
  .props-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: 600;
    font-size: 13px;
    color: var(--ink-2);
  }
  .n {
    margin-left: 6px;
    color: var(--ink-2);
    font-size: 12px;
  }
  .links {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .links :global(.panel) {
    background: var(--bg-raised);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 14px 16px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 24px;
    align-self: stretch;
  }
  .infobox {
    background: var(--bg-raised);
    border: 0;
    border-block: 1px solid var(--line-strong);
    padding: 10px;
    font-size: 13px;
  }
  .ol-head{font:600 10px var(--font-ui);letter-spacing:.09em;text-transform:uppercase}
  .infobox input,.infobox select{border:1px solid transparent;background:transparent;color:var(--ink);width:100%;min-width:0;padding:5px 3px;font:inherit;border-radius:var(--radius-sm)}
  .infobox select option{background:var(--bg-input)}
  .infobox input:hover,.infobox input:focus,.infobox select:hover,.infobox select:focus{background:var(--bg-input);border-color:var(--line-strong)}
  .fast :global(.input){padding:5px 3px;border-color:transparent;background:transparent;font:inherit}
  .fast :global(.input:focus),.fast :global(.input:hover){background:var(--bg-input);border-color:var(--line-strong)}
  .fast :global(.menu){min-width:180px;left:auto}
  .fast .plink{padding:5px 3px}
  .on-map{display:flex;width:100%;align-items:center;gap:7px;padding:8px 4px;font-weight:600;color:var(--accent)}
  .on-map span{flex:1;text-align:left;overflow-wrap:anywhere}
  .fact-edit,.editing button,.editing td>div:first-child{display:flex;align-items:center;gap:5px;text-align:left}
  .fact-edit :global(svg){opacity:.45;flex:none}
  .fact-edit:hover,.editing button{color:var(--accent)}
  .fact-edit:hover :global(svg){opacity:1}
  .editing td>div:first-child{justify-content:space-between;margin:3px 0 8px}
  .editing :global(.input){width:100%;min-width:0}
  .fast th{vertical-align:middle}
  .infobox{box-shadow:var(--paper-shadow)}
  .infobox table{table-layout:fixed}
  .infobox .ib-edit{justify-content:center;color:var(--accent);font-weight:600;width:100%;border-top:1px solid var(--line-strong);padding-top:10px;margin:6px 0 2px}
  .outline button small{color:var(--accent);margin-right:10px;font:italic 14px var(--font-display)}
  .ib-img{
    position:relative;display:block;box-sizing:border-box;resize:none;overflow:hidden;
    width:204px;min-width:204px;max-width:204px;height:204px;min-height:204px;max-height:204px;
    padding:0;margin:12px auto;border:1px solid var(--line-strong);background:var(--bg-embed);color:var(--ink-2)
  }
  .arms .ib-img:not(.bare){width:100%;min-width:0;max-width:none;height:auto;min-height:0;max-height:none;margin:0;aspect-ratio:3}
  .arms .ib-img img{object-fit:contain}
  .ib-img.bare{width:calc(100% - 8px);min-width:0;max-width:none;height:42px;min-height:0;margin:4px}
  .bare .drop{flex-direction:row;gap:8px;font:500 13px var(--font-ui);outline-offset:-4px}
  .infobox .bare .drop :global(svg){margin:0}
  .ib-img img,.drop{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
  .drop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font:600 18px var(--font-display);outline:1px dashed var(--line-strong);outline-offset:-7px}
  .drop :global(svg){color:var(--accent);margin-bottom:6px}
  button.ib-img:hover,.ib-img.overImage{outline:2px solid var(--accent);outline-offset:2px}
  table {
    width: 100%;
    margin-top: 8px;
    border-collapse: collapse;
  }
  th,
  td {
    padding: 5px 4px;
    vertical-align: top;
    text-align: left;
    line-height: 1.4;
    border-top: 1px solid var(--line);
  }
  th {
    width: 38%;
    font-weight: 600;
    color: var(--ink-2);
    overflow-wrap: anywhere;
  }
  td {
    color: var(--ink);
    overflow-wrap: anywhere;
  }
  .comma {
    color: var(--ink-3);
  }
  .ib-edit {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 6px 0 0;
    color: var(--ink-4);
    font-size: 12.5px;
  }
  .ib-edit:hover {
    color: var(--ink-2);
  }
  .outline {
    position: sticky;
    max-height:calc(100vh - 170px);
    overflow-y:auto;
    overscroll-behavior:contain;
    overflow-wrap:anywhere;
    top: 56px;
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding-left: 12px;
    border-left: 1px solid var(--line);
    font-size: 13px;
  }
  .ol-head {
    margin-bottom: 2px;
    font-weight: 600;
    color: var(--ink-2);
  }
  .outline button {
    text-align: left;
    color: var(--ink-3);
    line-height: 1.35;
  }
  .outline button.sub {
    padding-left: 12px;
  }
  .outline button:hover {
    color: var(--ink);
  }
  @container (min-width: 761px) and (max-width: 980px) {
    .note-width { padding-inline:24px; }
    .art-body { --box-column:min(var(--box-width),36%); gap:20px; }
  }
  .reveal{display:none}
  .many-values summary{cursor:pointer;color:var(--accent)}
  .many-values div{max-height:150px;overflow:auto;margin-top:5px;overflow-wrap:anywhere}
  .facts{min-width:0}
  .paired .crumbs{padding:8px 14px;border-bottom:1px solid var(--line);white-space:nowrap}
  .paired .crumbs .crumb{min-width:0;overflow:hidden}
  .paired .crumbs .ib{flex:none}
  @container(max-width:650px){
    .paired .crumbs .here,.paired .crumbs .crumb ~ .crumb,.paired .crumbs .sep{display:none}
  }
  .paired .note-width{padding-inline:clamp(16px,3cqw,36px)}
  .paired .wiki{padding-bottom:64px}
  .paired .note-heading:not(.illustrated){padding-top:20px}
  .paired .illustrated{margin-bottom:10px}
  .paired .title{font-size:clamp(26px,4cqw,38px)}
  .paired .art-head{margin-bottom:12px}
  .paired .art-body{gap:20px}
  @container (min-width:520px) and (max-width:760px){
    .infobox{display:grid;grid-template-columns:204px minmax(0,1fr);column-gap:16px;align-items:center}
    .infobox :global(.ib-title){grid-column:1/-1}
    .infobox .ib-img{margin:4px 0}
    .facts table{margin-top:0}
  }
  @container (max-width:760px){
    .paired .reveal{display:flex;align-items:center;gap:8px;width:100%;padding:10px;color:var(--accent);font-weight:600;background:var(--bg-raised);border:1px solid var(--line)}
    .paired .infobox:not(.referenceOpen){display:none}
    .paired .side{gap:0}
    .paired .infobox :global(.ib-title){display:none}
    .paired .reveal[aria-expanded=true]{border-bottom:0}
    .paired .infobox{border-radius:0 0 var(--radius) var(--radius)}
  }
  @container (max-width:519px){
    .paired .tabs{gap:10px}
    .paired .tabs button{font-size:12px}
    .paired .illustrated{padding-block:14px;min-height:var(--banner-height,108px)}
    .paired .chapter{letter-spacing:.05em;gap:4px}
    .paired .crumbs{gap:2px;padding-inline:8px}
    .paired .crumbs .crumb{min-width:0;overflow:hidden;white-space:nowrap}
  }
  @container (max-width: 760px) {
    .art-body {
      grid-template-columns: minmax(0, 1fr);
    }
    .side {
      order: -1;
    }
    .infobox {
      width:100%;
    }
    .outline {
      display: none;
    }
  }
  @container (max-width: 640px) {
    .note-width { padding-inline:18px }
    .wiki { padding-bottom:60px }
    .note-heading:not(.illustrated) { padding-top:20px }
    .title {
      font-size: 32px;
    }
  }
  .switch-view {
    display:flex; align-items:center; gap:6px; padding:6px 9px; flex:none;
    color:var(--accent); font:600 13px var(--font-ui); border-radius:var(--radius-sm)
  }
  .switch-view:hover,.switch-view:focus-visible { background:var(--bg-raised) }
  .crumbs .ib { flex:none }
  .crumbs .crumb { min-width:0; white-space:nowrap; overflow:hidden }
  .switch-view.on{background:var(--accent);color:var(--accent-ink)}
  @container(max-width:519px){
    .crumbs .here,.crumbs .sep,.crumbs .crumb ~ .crumb{display:none}
    .crumbs{gap:2px;padding-inline:8px}
    .switch-view{padding:6px}
  }
  .illustrated .title{font-size:clamp(26px,3.4cqw,38px)}
</style>
// Community modules (beta): installed from <world>/modules, run in a sandbox, switched on per device.
import {untrack} from 'svelte';
import {api} from '../api';
import {app} from '../store.svelte';
import {roll} from '../tools/dice';
import {initiative} from '../tools/initiative.svelte';
import {fmtIso,fmtLong} from '../calendar';
import {dismiss,moduleTools,tools} from '../toolkit.svelte';
import {readBlocks,type Block} from './blocks';
import {MAX_CODE,readManifest,validOption,type Manifest,type Permission} from './manifest';
import {startSandbox,type Sandbox} from './sandbox';

export interface Installed {folder:string;manifest?:Manifest;code:string;hash:string;error?:string}
interface Running {
  box:Sandbox;hash:string;panel:boolean;ready:boolean;blocks:Block[];error:string;commands:{id:string;name:string;icon:string}[];
}
const TRUST='gm-community-modules-v1';
const MAX_STORAGE=250_000;

class Community {
  /** Off until the DM accepts the beta on this device. */
  enabled=$state(false);
  installed=$state.raw<Installed[]>([]);
  running=$state<Record<string,Running>>({});
  failures=$state<Record<string,string>>({});
  // Approval covers the exact files that were switched on, so a changed module asks again.
  private trusted=$state<Record<string,string>>({});

  constructor(){
    try{
      const saved=JSON.parse(localStorage.getItem(TRUST)??'{}');
      this.enabled=saved.enabled===true;
      if(saved.on&&typeof saved.on==='object')this.trusted=saved.on;
    }catch{ /* Start with everything off. */ }
  }
  private remember(){localStorage.setItem(TRUST,JSON.stringify({enabled:this.enabled,on:this.trusted}))}

  isOn(m:Installed){return !!m.manifest&&this.trusted[m.manifest.id]===m.hash}
  changed(m:Installed){return !!m.manifest&&!!this.trusted[m.manifest.id]&&!this.isOn(m)}

  /** Re-read the folder and bring what's running in line with it. */
  async load(){
    const world=app.worldPath;
    // On the bookshelf no world is open, so there is no folder to read.
    const files=!world&&api.backend==='sqlite'?[]:await api.listModules().catch(error=>{app.notify('Could not read the modules folder: '+error,'error');return []});
    if(world!==app.worldPath)return;
    this.installed=files.map(f=>{
      try{
        const manifest=readManifest(f.manifest);
        if(manifest.id!==f.folder)throw Error(`The folder must be named "${manifest.id}", like the id in module.json.`);
        if(!f.code.trim())throw Error('main.js is missing or empty.');
        return {folder:f.folder,manifest,code:f.code,hash:f.hash};
      }catch(error){return {folder:f.folder,code:'',hash:f.hash,error:(error as Error).message}}
    });
    this.failures={};
    this.sync();
  }

  private sync(){
    for(const [id,run] of Object.entries(this.running)){
      const m=this.installed.find(m=>m.manifest?.id===id);
      if(!this.enabled||!m||!this.isOn(m)||run.hash!==m.hash)this.stop(id);
    }
    if(this.enabled)for(const m of this.installed)if(this.isOn(m)&&!this.running[m.manifest!.id]&&!this.failures[m.manifest!.id])this.start(m);
  }

  setEnabled(on:boolean){this.enabled=on;this.remember();this.failures={};this.sync()}
  setOn(m:Installed,on:boolean){
    const id=m.manifest!.id;
    if(on)this.trusted[id]=m.hash;else delete this.trusted[id];
    delete this.failures[id];
    this.remember();
    this.sync();
  }
  restart(m:Installed){
    const id=m.manifest!.id;
    this.stop(id);delete this.failures[id];this.sync();
  }

  options(m:Manifest):Record<string,string|number|boolean>{
    const saved=(app.settings.moduleSettings as Record<string,Record<string,unknown>>|undefined)?.[m.id]??{};
    return Object.fromEntries(m.settings.map(o=>[o.key,validOption(o,saved[o.key])]));
  }
  async setOption(m:Manifest,key:string,value:unknown){
    const all=(app.settings.moduleSettings as Record<string,Record<string,unknown>>|undefined)??{};
    await app.setSetting('moduleSettings',{...all,[m.id]:{...this.options(m),[key]:value}});
    this.running[m.id]?.box.post({t:'settings',settings:this.options(m)});
  }

  async install(files:File[]){
    const manifestFile=files.find(f=>f.name==='module.json'),codeFile=files.find(f=>f.name==='main.js');
    if(!manifestFile||!codeFile)throw Error('Choose both module.json and main.js.');
    if(codeFile.size>MAX_CODE||manifestFile.size>MAX_CODE)throw Error('Module files must be smaller than 1 MB.');
    return this.save(await manifestFile.text(),await codeFile.text());
  }
  async save(manifestText:string,code:string){
    const manifest=readManifest(manifestText);
    if(!code.trim())throw Error('main.js is empty.');
    await api.saveModule(manifest.id,manifestText,code);
    await this.load();
    return manifest;
  }
  async remove(m:Installed){
    await api.deleteModule(m.folder);
    if(m.manifest){delete this.trusted[m.manifest.id];this.remember()}
    await this.load();
  }

  stop(id:string){
    const run=this.running[id];
    if(!run)return;
    run.box.stop();
    delete this.running[id];
    const tool=moduleTools.find(t=>t.module===id);
    if(tool){
      dismiss(tool.name);
      moduleTools.splice(moduleTools.indexOf(tool),1);
    }
  }
  stopAll(){for(const id of Object.keys(this.running))this.stop(id);this.installed=[]}

  private start(m:Installed){
    const manifest=m.manifest!,id=manifest.id;
    const box=startSandbox(m.code,this.options(manifest),message=>void this.receive(manifest,message),reason=>{
      this.stop(id);
      this.failures[id]=reason;
      app.notify(`${manifest.name} stopped: ${reason}`,'error');
    });
    this.running[id]={box,hash:m.hash,panel:false,ready:false,blocks:[],error:'',commands:[]};
  }

  private async receive(m:Manifest,message:Record<string,unknown>){
    const run=this.running[m.id];
    if(!run)return;
    switch(message.t){
      case 'ready':run.ready=true;break;
      case 'blocks':run.blocks=readBlocks(message.blocks);run.error='';break;
      case 'error':run.error=String(message.text).slice(0,400);break;
      case 'panel':
        if(run.panel)break;
        run.panel=true;
        moduleTools.push({name:toolName(m),group:'Modules',key:'',icon:m.icon,module:m.id,page:m.opens==='page'});
        break;
      case 'command':{
        const id=String(message.id).slice(0,60);
        run.commands=[...run.commands.filter(c=>c.id!==id),{id,name:String(message.name).slice(0,80),icon:String(message.icon??m.icon)}].slice(0,30);
        break;
      }
      case 'call':{
        const reply=(value:unknown,error?:string)=>this.running[m.id]===run&&run.box.post({t:'reply',id:message.id,value,error});
        try{reply(await this.call(m,String(message.method),Array.isArray(message.args)?message.args:[]))}
        catch(error){reply(null,(error as Error)?.message||String(error))}
      }
    }
  }

  /** The only door from a module into the campaign. Check permission before anything else. */
  private async call(m:Manifest,method:string,args:unknown[]):Promise<unknown>{
    const need=(p:Permission)=>{if(!m.permissions.includes(p))throw Error(`Add "${p}" to permissions in module.json to use ${method}.`)};
    const text=(v:unknown,max:number)=>{
      if(typeof v!=='string'||!v.trim())throw Error(`${method} needs some text.`);
      if(v.length>max)throw Error(`${method} was given too much text.`);
      return v;
    };
    const brief=(id:string)=>{
      const p=app.pageById.get(id);
      return p&&{id:p.id,title:p.title,type:app.typeById.get(p.type_id)?.name??'',subtype:p.subtype,summary:p.summary,date:p.date??'',pinned:p.pinned};
    };
    switch(method){
      case 'notes.list':need('notes:read');return app.pages.map(p=>brief(p.id));
      case 'notes.current':need('notes:read');return app.view.name==='page'?brief(app.view.id)??null:null;
      case 'notes.search':need('notes:read');return (await api.search(text(args[0],200),30)).flatMap(h=>brief(h.id)??[]);
      case 'notes.get':{
        need('notes:read');
        const p=await app.readNote(String(args[0]));
        return p&&{...brief(p.id),body:p.body,properties:JSON.parse(JSON.stringify(p.props))};
      }
      case 'notes.open':if(!app.pageById.has(String(args[0])))throw Error('That note does not exist.');app.go({name:'page',id:String(args[0])});return true;
      case 'notes.create':{
        need('notes:add');
        const note=(args[0]??{}) as Record<string,unknown>;
        const title=text(note.title,200).trim();
        if(app.pageByTitle.has(title.toLowerCase()))throw Error(`A note called "${title}" already exists.`);
        const type=note.type?app.types.find(t=>[t.id,t.name.toLowerCase()].includes(String(note.type).toLowerCase())):app.typeById.get(app.noteType);
        if(!type)throw Error(`This campaign has no "${String(note.type).slice(0,40)}" type.`);
        const p=await app.savePage({type_id:type.id,title,subtype:typeof note.subtype==='string'?note.subtype.slice(0,60):'',
          body:note.body==null||note.body===''?'':text(note.body,200_000)});
        return brief(p.id);
      }
      case 'notes.append':need('notes:add');await app.appendToNote(String(args[0]),text(args[1],100_000));return true;
      case 'initiative.get':need('initiative:read');return fight();
      case 'calendar.today':return {date:fmtIso(app.today),label:fmtLong(app.calendar,app.today)};
      case 'storage.get':return JSON.parse(JSON.stringify(app.settings['module:'+m.id]??null));
      case 'storage.set':{
        const saved=JSON.stringify(args[0]??null);
        if(saved.length>MAX_STORAGE)throw Error('A module can store up to 250 KB.');
        await app.setSetting('module:'+m.id,JSON.parse(saved));
        return true;
      }
      case 'roll':{
        const r=roll(text(args[0],100));
        if(!r)throw Error('That is not a roll Gamemaster understands.');
        app.logRoll(r);
        return {expr:r.expr,total:r.total,dice:r.parts.flatMap(p=>p.rolls)};
      }
      case 'notify':app.notify(`${m.name}: ${text(args[0],200)}`);return true;
    }
    throw Error(`Gamemaster has no ${method.slice(0,60)}.`);
  }

  /** Tell running modules that something happened, if they may know about it. */
  emit(name:string,data:unknown,permission?:Permission){
    for(const m of this.installed){
      if(m.manifest&&(!permission||m.manifest.permissions.includes(permission)))
        this.running[m.manifest.id]?.box.post({t:'event',name,data});
    }
  }
  /** Commands from every running module, for search and Hotkeys. */
  commands(){
    return this.installed.flatMap(m=>m.manifest?(this.running[m.manifest.id]?.commands??[]).map(c=>({
      key:`module:${m.manifest!.id}:${c.id}`,module:m.manifest!.name,name:c.name,icon:c.icon,
      run:()=>this.post(m.manifest!.id,{t:'command',id:c.id})
    })):[]);
  }
  post(id:string,message:unknown){this.running[id]?.box.post($state.snapshot(message))}
}

function toolName(m:Manifest){
  const taken=(name:string)=>moduleTools.some(t=>t.name===name)||coreNames.has(name.toLowerCase());
  return taken(m.name)?`${m.name} (${m.id})`:m.name;
}
const coreNames=new Set<string>([...tools.map(t=>t.name.toLowerCase()),'settings','notes','vtt']);

function fight(){
  const c=initiative.combat;
  return {started:c.started,paused:!!c.paused,round:c.round,turn:c.started?c.turn:-1,
    list:c.list.map(x=>({name:x.name,side:x.side,initiative:x.init,hp:x.hp,max:x.max,temp:x.temp,ac:x.ac,conditions:[...x.conditions],note:x.page??''}))};
}

export const community=new Community();

/** Call once from App: watches the campaign and forwards the events modules can listen for. */
export function watchModules(){
  $effect(()=>{
    void app.worldPath;
    if(!app.ready)return;
    untrack(()=>{community.stopAll();void community.load()});
  });
  $effect(()=>{
    const id=app.view.name==='page'?app.view.id:'';
    if(id)untrack(()=>community.emit('note-opened',{id,title:app.pageById.get(id)?.title??''},'notes:read'));
  });
  $effect(()=>{
    const day={date:fmtIso(app.today),label:fmtLong(app.calendar,app.today)};
    untrack(()=>community.emit('day-changed',day));
  });
  $effect(()=>{
    const c=initiative.combat;
    void c.turn;void c.round;void c.started;
    untrack(()=>community.emit('turn-changed',fight(),'initiative:read'));
  });
  $effect(()=>{
    const r=app.sidekick.dice[0];
    if(r)untrack(()=>community.emit('dice-rolled',{expr:r.expr,total:r.total}));
  });
}

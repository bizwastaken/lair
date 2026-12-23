// Changes made on the Customise sidebar page. Every one can be undone, one at a time.
import {app} from './store.svelte';
import {api} from './api';
import {applySet,layoutOf,missingTypes,nameFixed,PARTY,type Category,type CategorySet,type SidebarLayout,withLook} from './categories';
import type {Template} from './templates';
import type {PageType} from './types';

const KEY='sidebarV1';
type Undo=()=>Promise<void>;

class CategoryEdits {
  private steps=$state.raw<Undo[]>([]);
  private world:string|null=null;
  private queue:Promise<unknown>=Promise.resolve();
  busy=$state(false);
  get canUndo(){return this.steps.length>0&&this.world===app.worldPath&&!this.busy}

  /** One at a time, so a quick second change starts from the first one's result. */
  private run(work:(undo:(step:Undo)=>void)=>Promise<void>,remember=true){
    const job=async()=>{
      if(this.world!==app.worldPath){this.world=app.worldPath;this.steps=[]}
      const back:Undo[]=[];
      this.busy=true;
      try{await work(step=>back.unshift(step))}
      catch(e){app.notify(typeof e==='string'?e:e instanceof Error?e.message:'Could not change the sidebar.','error')}
      finally{
        // What was done before a failure can still be undone.
        if(remember&&back.length)this.steps=[...this.steps.slice(-49),async()=>{for(const step of back)await step()}];
        this.busy=false;
      }
    };
    return this.queue=this.queue.then(job,job);
  }
  undo(){
    return this.run(async()=>{
      const step=this.steps.at(-1);
      if(!step)return;
      this.steps=this.steps.slice(0,-1);
      try{await step()}finally{await app.refresh()}
    },false);
  }
  private async setLayout(next:SidebarLayout,undo:(step:Undo)=>void){
    const old=$state.snapshot(app.settings[KEY])??null;
    undo(()=>app.setSetting(KEY,old));
    await app.setSetting(KEY,next);
  }
  /** Change some of a type's fields. Undo puts back only those. */
  private async setType(id:string,change:Partial<PageType>,undo:(step:Undo)=>void){
    const patch=async(c:Partial<PageType>)=>{
      const type=app.typeById.get(id);
      if(type)await api.saveType({...$state.snapshot(type) as PageType,...c});
      await app.refresh();
    };
    const type=$state.snapshot(app.typeById.get(id)) as PageType|undefined;
    if(!type)return;
    const old=Object.fromEntries(Object.keys(change).map(k=>[k,type[k as keyof PageType]])) as Partial<PageType>;
    undo(()=>patch(old));
    await patch(change);
  }
  private now(){return layoutOf(app.categories,app.settings[KEY])}

  layout(change:(layout:SidebarLayout)=>SidebarLayout){
    return this.run(async undo=>this.setLayout(change(this.now()),undo));
  }
  rename(cat:Category,name:string){
    return this.run(async undo=>{
      if(!cat.party)await this.setType(cat.id,{plural:name},undo);
      await this.setLayout(withLook(this.now(),cat.id,{name}),undo);
    });
  }
  renameOne(cat:Category,one:string){
    if(nameFixed(cat))return;
    return cat.party?this.layout(l=>withLook(l,PARTY,{one})):this.run(undo=>this.setType(cat.id,{name:one},undo));
  }
  icon(cat:Category,icon:string){
    return this.run(async undo=>{
      if(!cat.party)await this.setType(cat.id,{icon},undo);
      await this.setLayout(withLook(this.now(),cat.id,{icon}),undo);
    });
  }
  hide(cat:Category,hidden:boolean){return this.layout(l=>withLook(l,cat.id,{hidden}))}
  wear(set:CategorySet){
    return this.run(async undo=>{
      const next=applySet(set,$state.snapshot(app.types) as PageType[],app.settings[KEY]);
      for(const t of next.types)await this.setType(t.id,{name:t.name,plural:t.plural,icon:t.icon},undo);
      await this.setLayout(next.layout,undo);
    });
  }
  private async addType(type:PageType,undo:(step:Undo)=>void){
    const saved=await api.saveType(type);
    undo(async()=>{await api.deleteType(saved.id);await app.refresh()});
    await app.refresh();
    return saved.id;
  }
  /** Returns the new category's id. */
  async add(group:string){
    let id='';
    await this.run(async undo=>{
      const names=new Set([...app.categoryById.values()].map(c=>c.name.toLowerCase()));
      let name='New category';
      for(let i=2;names.has(name.toLowerCase());i++)name='New category '+i;
      id=await this.addType({id:'',name:'Note',plural:name,icon:'star',color:app.types.at(-1)?.color??'',subtypes:[],fields:[],body_template:'',
        sort:Math.max(0,...app.types.map(t=>t.sort))+1},undo);
      const layout=this.now();
      await this.setLayout({...layout,groups:layout.groups.map(g=>({...g,cats:[...g.cats.filter(c=>c!==id),...(g.id===group?[id]:[])]}))},undo);
    });
    return id;
  }
  /** Put back a built-in category this world removed. */
  bringBack(id:string){
    return this.run(async undo=>{
      const type=missingTypes(app.types).find(t=>t.id===id);
      if(type)await this.addType(type,undo);
    });
  }
  /** Remove a category the DM made. Its notes and templates go to `to` first; with notes left behind, storage refuses. */
  remove(cat:Category,to?:string){
    return this.run(async undo=>{
      if(cat.builtIn)return;
      const type=$state.snapshot(app.typeById.get(cat.id)) as PageType;
      const ids=app.pages.filter(p=>p.type_id===cat.id).map(p=>p.id);
      if(ids.length&&!to)throw Error('Choose where its notes should go first.');
      if(ids.length&&to){
        const moved=await app.moveNotes(ids,to);
        undo(async()=>{await app.moveNotes(moved.filter(id=>app.pageById.get(id)?.type_id===to),cat.id);await app.refresh()});
        await app.refresh();
      }
      const mine=(app.settings.templates as Template[]|undefined)?.filter(t=>t.typeId===cat.id).map(t=>t.id)??[];
      const file=(from:string,into:string)=>app.setSetting('templates',(app.settings.templates as Template[]).map(t=>mine.includes(t.id)&&t.typeId===from?{...t,typeId:into}:t));
      if(mine.length&&to){
        undo(()=>file(to,cat.id));
        await file(cat.id,to);
      }
      for(const t of app.types)if(t.id!==cat.id&&t.fields.some(f=>f.ref===cat.id)){
        await this.setType(t.id,{fields:($state.snapshot(t.fields) as PageType['fields']).map(f=>f.ref===cat.id?{...f,ref:to}:f)},undo);
      }
      const layout=this.now();
      await this.setLayout({groups:layout.groups.map(g=>({...g,cats:g.cats.filter(c=>c!==cat.id)})),
        cats:Object.fromEntries(Object.entries(layout.cats).filter(([id])=>id!==cat.id))},undo);
      await api.deleteType(cat.id);
      undo(async()=>{await api.saveType(type);await app.refresh()});
      await app.refresh();
      if(app.view.name==='type'&&app.view.id===cat.id)app.go({name:'home'});
    });
  }
}
export const categoryEdits=new CategoryEdits();

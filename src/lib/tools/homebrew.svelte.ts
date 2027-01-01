import {api} from '../api';
import type {Entry} from './compendium.svelte';

interface Collection {
  entries: Entry[];
  hidden: string[];
  history: Entry[];
  imports: Record<string,string>;
}

function empty():Collection {
  return {entries:[],hidden:[],history:[],imports:{}};
}

class Homebrew {
  data=$state.raw<Collection>(empty());
  revision=-1;
  folder='';
  store='';
  saving=false;

  async open(folder:string,settings:Record<string,unknown>){
    this.revision=-1;
    this.folder=folder;
    this.data=empty();
    const {revision,body,store,sources}=await api.readHomebrew();
    const data:Collection={...empty(),...JSON.parse(body)};
    const known=new Map(data.entries.map(e=>[e.slug,e]));
    let changed=false;
    for(const source of [{...settings,folder},...sources]){
      const origin=String(source.name||String(source.folder).split(/[\\/]/).pop());
      for(const key of ['customCreatures','customItems','customSpells']){
        const list=source[key];
        if(!Array.isArray(list))continue;
        for(const e of list as Entry[]){
          if(!e?.slug||!e.name||!e.data||!e.kind)continue;
          const id=String(source.folder)+'/'+e.slug;
          if(data.imports[id])continue;
          const existing=known.get(e.slug);
          let slug=e.slug;
          // A renamed campaign still contains its pre-Library entries. Compare
          // against the imported originals, even if the Library has since changed.
          const original=existing&&(data.history.find(item=>item.slug===existing.slug)??existing);
          if(original&&JSON.stringify(original.data)!==JSON.stringify({...e.data,slug:e.slug})){
            slug='custom-'+crypto.randomUUID();
          }
          if(!known.has(slug)){
            const entry={...e,slug,origin,source:'Custom',data:{...e.data,slug}};
            data.entries.push(entry);
            known.set(slug,entry);
          }
          data.imports[id]=slug;
          changed=true;
        }
      }
    }
    this.data=data;
    this.store=store;
    this.revision=revision;
    if(changed)await this.commit(data);
  }

  resolve(slug:string){
    return this.data.imports[this.folder+'/'+slug]??slug;
  }

  private async commit(next:Collection){
    if(this.revision<0||this.saving)throw Error('Library unavailable');
    this.saving=true;
    try{
      await api.saveHomebrew(this.store,this.revision,JSON.stringify(next));
      this.revision++;
      this.data=next;
    }finally{this.saving=false}
  }

  async save(entry:Entry){
    const old=this.data.entries.find(e=>e.slug===entry.slug);
    const history=old?[...this.data.history,old]:this.data.history;
    const saved={...entry,origin:old?.origin,version:old?crypto.randomUUID():undefined};
    await this.commit({...this.data,history,entries:[saved,...this.data.entries.filter(e=>e.slug!==entry.slug)]});
  }

  // Keep the last copy available to existing links and prepared encounters.
  async hide(slug:string,hide:boolean){
    const hidden=this.data.hidden.filter(id=>id!==slug);
    if(hide)hidden.push(slug);
    await this.commit({...this.data,hidden});
  }
}
export const homebrew=new Homebrew();

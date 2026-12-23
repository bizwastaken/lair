export type Slot='top'|'bottom';
export type DockTab={name:string;slot:Slot;pinned:boolean};
export const opposite=(slot:Slot):Slot=>slot==='top'?'bottom':'top';

export function activeTab(tabs:DockTab[],slot:Slot,detached:Record<string,boolean>){
  return tabs.filter(t=>t.slot===slot&&!detached[t.name]).at(-1);
}

// New tools join the upper tab group. A deliberate move or a pin takes precedence.
export function destination(tabs:DockTab[],name:string):Slot{
  return tabs.find(t=>t.name===name)?.slot??'top';
}

export function restoreTabs(raw:string|null,allowed:string[]):DockTab[]{
  const tabs:DockTab[]=[];
  try{
    const saved=JSON.parse(raw??'[]');
    if(Array.isArray(saved))for(const t of saved){
      if(t?.pinned&&allowed.includes(t.name)&&(t.slot==='top'||t.slot==='bottom')&&!tabs.some(v=>v.name===t.name))
        tabs.push({name:t.name,slot:t.slot,pinned:true});
    }
  }catch{ /* Ignore invalid device preferences. */ }
  return tabs;
}

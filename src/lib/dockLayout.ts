export type Slot='top'|'bottom';
export type DockTab={name:string;slot:Slot;pinned:boolean};
export const opposite=(slot:Slot):Slot=>slot==='top'?'bottom':'top';

export function activeTab(tabs:DockTab[],slot:Slot,detached:Record<string,boolean>){
  return tabs.filter(t=>t.slot===slot&&!detached[t.name]).at(-1);
}

// Use an empty pane first. Protect pinned tabs and keep the two combat tools apart.
export function destination(tabs:DockTab[],name:string,detached:Record<string,boolean>):Slot{
  const existing=tabs.find(t=>t.name===name);
  if(existing)return existing.slot;
  const top=activeTab(tabs,'top',detached);
  const bottom=activeTab(tabs,'bottom',detached);
  const partner=name==='Initiative'?'Creatures':name==='Creatures'?'Initiative':undefined;
  if(partner){
    if(top?.name===partner)return 'bottom';
    if(bottom?.name===partner)return 'top';
  }
  if(!top&&!bottom)return name==='Creatures'?'bottom':'top';
  if(!top)return 'top';
  if(!bottom)return 'bottom';
  return bottom.pinned&&!top.pinned?'top':'bottom';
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

// Local navigation only. Never copy page contents into the workspace.
export type Pane = 'main' | 'side';
export interface Tabs {
  main:string[];
  side:string[];
  active:string|null;
  beside:string|null;
  locked:string[];
  closed:{id:string;pane:Pane}[];
}

export function emptyTabs():Tabs {
  return {main:[],side:[],active:null,beside:null,locked:[],closed:[]};
}

export function restoreTabs(raw:string|null, pages:ReadonlyMap<string,unknown>):Tabs {
  const t=emptyTabs();
  if(!raw)return t;
  try {
    const data=JSON.parse(raw);
    const clean=(a:unknown):string[]=>Array.isArray(a)?[...new Set(a.filter(id=>pages.has(id)))]:[];
    t.main=clean(data?.main);
    t.side=clean(data?.side).filter(id=>!t.main.includes(id));
    t.active=t.main.includes(data?.active)?data.active:null;
    t.beside=t.side.includes(data?.beside)?data.beside:t.side[0]??null;
    t.locked=clean(data?.locked).filter(id=>t.main.includes(id)||t.side.includes(id));
  } catch { return emptyTabs(); }
  return t;
}

function remove(t:Tabs,pane:Pane,id:string) {
  const list=t[pane],i=list.indexOf(id);
  if(i<0)return;
  list.splice(i,1);
  const key=pane==='main'?'active':'beside';
  if(t[key]===id)t[key]=list[i]??list[i-1]??null;
}

/** Take a note out of the tabs without closing it, for a window of its own. */
export function takeTab(t:Tabs,id:string):Pane {
  const pane=t.side.includes(id)?'side':'main';
  remove(t,pane,id);
  return pane;
}

/** Put `item` before `before`, or at the end. */
export function reorder<T>(list:T[],item:T,before:T|null):T[]{
  if(item===before)return list;
  const rest=list.filter(x=>x!==item),i=before===null?-1:rest.indexOf(before);
  return i<0?[...rest,item]:[...rest.slice(0,i),item,...rest.slice(i)];
}

// One editor per note, including during cross-pane moves.
export function selectTab(t:Tabs,id:string,pane:Pane,before?:string|null) {
  remove(t,pane==='main'?'side':'main',id);
  const list=t[pane];
  if(!list.includes(id)||before!==undefined&&before!==id){
    if(list.includes(id))list.splice(list.indexOf(id),1);
    const i=before?list.indexOf(before):-1;
    list.splice(i<0?list.length:i,0,id);
  }
  t[pane==='main'?'active':'beside']=id;
  t.closed=t.closed.filter(c=>c.id!==id);
}

export function closeTab(t:Tabs,id:string,deleted=false) {
  if(!deleted&&t.locked.includes(id))return;
  const pane=t.side.includes(id)?'side':'main';
  t.closed=t.closed.filter(c=>c.id!==id);
  if(!deleted&&t[pane].includes(id))t.closed=[...t.closed.slice(-19),{id,pane}];
  if(deleted){
    // A stale selection or duplicate left by an older layout must not survive deletion.
    for(const side of ['main','side'] as const){
      const i=t[side].indexOf(id);
      t[side]=t[side].filter(k=>k!==id);
      const key=side==='main'?'active':'beside';
      if(t[key]===id)t[key]=t[side][Math.max(0,i)]??t[side].at(-1)??null;
    }
  }else remove(t,pane,id);
  t.locked=t.locked.filter(k=>k!==id);
}

export function mergeTabs(t:Tabs) {
  t.main.push(...t.side);
  t.side=[];
  t.beside=null;
}


// Picking up a tab with the mouse. Note tabs and tool tabs share this: let go on a
// tab bar to move it there, on the right sidebar for a tool, or anywhere else to give
// it a window of its own. Pointer events are used because the browser's own drag and
// drop doesn't say where a tab was let go outside the window.
import {app} from './store.svelte';
import {panes} from './panes.svelte';
import {dockVisible,orderPreparation,orderTool,placeTool,wideTool,workspace,type Tool} from './toolkit.svelte';
import type {Pane} from './noteTabs';
import type {Slot} from './dockLayout';

export type Dragged={title:string;icon:string}&({note:string}|{tool:Tool});
export type Target={to:Pane|Slot|'window'|'cancel';before:string|null;bar:boolean};
export const tabDrag=$state<{item:Dragged|null;x:number;y:number;target:Target}>({item:null,x:0,y:0,target:{to:'window',before:null,bar:false}});

/** What letting go here will do. */
export function outcome(){
  const {item,target}=tabDrag;
  if(!item)return '';
  if(target.to==='window')return 'Open in its own window';
  if(target.to==='cancel')return 'Release to cancel';
  if(target.to==='side')return 'Open beside';
  if(target.to==='main')return 'Move here';
  return target.to==='top'?'Right sidebar, top':'Right sidebar, bottom';
}
/** The tab a bar should mark as the drop place, '' for its end, or null when it isn't the target. */
export function markerIn(bar:Pane|Slot){
  return tabDrag.item&&tabDrag.target.bar&&tabDrag.target.to===bar?tabDrag.target.before??'':null;
}

const SPLIT=706; // The narrowest main area that can show two notes.
function targetAt(x:number,y:number,item:Dragged):Target{
  const away:Target={to:'window',before:null,bar:false};
  if(x<0||y<0||x>=innerWidth||y>=innerHeight)return away;
  const el=document.elementFromPoint(x,y);
  const bar=el?.closest<HTMLElement>('[data-tab-bar]');
  const place=bar?.dataset.tabBar as Pane|Slot|undefined;
  const forNotes=place==='main'||place==='side';
  if(bar&&place&&('note' in item?forNotes:!forNotes||place==='main'&&wideTool(item.tool))){
    const next=[...bar.querySelectorAll<HTMLElement>('[data-tab]')].find(t=>{const r=t.getBoundingClientRect();return x<r.left+r.width/2});
    return {to:place,before:next?.dataset.tab??null,bar:true};
  }
  if('tool' in item){
    const side=el?.closest('.combat-sidebar');
    if(side){
      const halves=side.querySelectorAll('aside > section[aria-label$=" tools"]'),box=side.getBoundingClientRect();
      const middle=halves.length===2?halves[1].getBoundingClientRect().top:box.top+box.height/2;
      return {to:y<middle?'top':'bottom',before:null,bar:false};
    }
    if(!dockVisible()&&x>innerWidth-90)return {to:y<innerHeight/2?'top':'bottom',before:null,bar:false};
    if(wideTool(item.tool)&&el?.closest('main,.pane-stack'))return {to:'main',before:null,bar:false};
  }else{
    const stack=el?.closest('.pane-stack');
    if(stack?.matches('.right-stack'))return {to:'side',before:null,bar:false};
    if(stack&&document.querySelector('.right-stack'))return {to:'main',before:null,bar:false};
    const box=stack?.getBoundingClientRect();
    if(box&&!document.querySelector('.right-stack')&&box.width>=SPLIT&&x>box.right-box.width*.25)return {to:'side',before:null,bar:false};
  }
  return {to:'cancel',before:null,bar:false};
}
function land(item:Dragged,target:Target,at:{x:number;y:number}){
  if(target.to==='cancel')return;
  if('note' in item){
    if(target.to==='window')app.popNote(item.note,at);
    else if(target.to==='main'||target.to==='side')app.moveTab(item.note,target.to,target.before);
    return;
  }
  const {tool}=item;
  if(target.to==='window')panes.get(tool.name)?.toggle(at);
  else if(target.to==='main'){workspace(tool);orderPreparation(tool.name,target.before)}
  else if(target.to!=='side'){
    placeTool(tool,target.to);
    if(target.bar)orderTool(tool.name,target.before);
  }
}

/** For a tab's onpointerdown. A press that doesn't move stays a click. */
export function grab(e:PointerEvent,item:Dragged){
  if(e.button!==0||e.pointerType==='touch')return;
  const tab=e.currentTarget as HTMLElement,startX=e.clientX,startY=e.clientY;
  const move=(ev:PointerEvent)=>{
    if(ev.pointerId!==e.pointerId)return;
    if(!tabDrag.item){
      if(Math.hypot(ev.clientX-startX,ev.clientY-startY)<6)return;
      // Keeps the drag alive when the pointer leaves the window.
      try{tab.setPointerCapture(ev.pointerId)}catch{/* The tab went away; the window still hears the pointer. */}
      tabDrag.item=item;
      document.documentElement.classList.add('dragging-tab');
    }
    tabDrag.x=ev.clientX;tabDrag.y=ev.clientY;
    const next=targetAt(ev.clientX,ev.clientY,item);
    const prev=tabDrag.target;
    if(next.to!==prev.to||next.before!==prev.before||next.bar!==prev.bar)tabDrag.target=next;
  };
  const stop=()=>{
    removeEventListener('pointermove',move);
    removeEventListener('pointerup',up);
    removeEventListener('pointercancel',stop);
    removeEventListener('keydown',key,true);
    tabDrag.item=null;
    document.documentElement.classList.remove('dragging-tab');
  };
  const up=(ev:PointerEvent)=>{
    if(ev.pointerId!==e.pointerId)return;
    const dragged=!!tabDrag.item;
    const target=dragged?targetAt(ev.clientX,ev.clientY,item):null;
    stop();
    if(!target)return;
    // The release also counts as a click on the tab it started from.
    const ignore=(c:MouseEvent)=>{c.preventDefault();c.stopPropagation()};
    addEventListener('click',ignore,{capture:true,once:true});
    setTimeout(()=>removeEventListener('click',ignore,true));
    land(item,target,{x:ev.screenX,y:ev.screenY});
  };
  const key=(k:KeyboardEvent)=>{
    if(k.key!=='Escape'||!tabDrag.item)return;
    k.preventDefault();k.stopPropagation();
    stop();
  };
  addEventListener('pointermove',move);
  addEventListener('pointerup',up);
  addEventListener('pointercancel',stop);
  addEventListener('keydown',key,true);
}

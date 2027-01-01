import {StateField, type EditorState} from '@codemirror/state';
import {EditorView,Decoration,WidgetType,keymap} from '@codemirror/view';
import {codeFolding,foldState,foldEffect,foldedRanges,unfoldEffect} from '@codemirror/language';
import {isolateHistory} from '@codemirror/commands';
import {headings,reorder,type Heading} from './sections';

export const outline=StateField.define<Heading[]>({
  create:s=>headings(s.doc.toString()),
  update:(list,tr)=>tr.docChanged?headings(tr.newDoc.toString()):list
});

function siblings(state:EditorState,h:Heading){
  return state.field(outline).filter(x=>x.parent===h.parent&&x.level===h.level);
}

function unfold(state:EditorState,start:number,end:number){
  const effects=[];
  for(const r=foldedRanges(state).iter();r.value;r.next()){
    if(r.from<end&&r.to>start)effects.push(unfoldEffect.of({from:r.from,to:r.to}));
  }
  return effects;
}

// Fold individual scenes independently, leaving their group heading visible.
export function foldSections(view:EditorView,starts:number[],keep?:number){
  const state=view.state;
  const effects=unfold(state,0,state.doc.length);
  const list=state.field(outline);
  const targets=new Set(starts);
  for(const h of list){
    if(!targets.has(h.start)||h.start===keep||list.some(c=>c.parent===h.start&&targets.has(c.start)))continue;
    const to=h.end===state.doc.length?h.end:h.end-1;
    if(to>h.body)effects.push(foldEffect.of({from:h.body,to}));
  }
  view.dispatch({effects,selection:{anchor:keep??0}});
}

export function reveal(view:EditorView,start:number,yMargin=65){
  if(start<0||start>view.state.doc.length)return;
  view.dispatch({effects:[...unfold(view.state,start,start+1),EditorView.scrollIntoView(start,{y:'start',yMargin})]});
  view.requestMeasure({
    read(v){
      const block=Array.from(v.contentDOM.querySelectorAll<HTMLElement>('.cm-rendered-callout'))
        .find(el=>Number(el.dataset.start)<=start&&Number(el.dataset.end)>=start);
      if(block)return block;
      if(start>v.state.doc.length)return null;
      const {node}=v.domAtPos(start);
      return (node.nodeType===1?node as Element:node.parentElement)?.closest('.cm-line');
    },
    write(el,v){
      if(!el?.isConnected)return;
      const details=el.querySelector('details');
      if(details&&!details.open){details.open=true;v.requestMeasure()}
      el.classList.add('cm-jump-target');
      setTimeout(()=>el.classList.remove('cm-jump-target'),1550);
    }
  });
}

function move(v:EditorView,h:Heading,target?:Heading){
  if(!target)return false;
  const change=reorder(v.state.doc.toString(),h,target);
  if(!change)return false;
  const {from,to,insert,anchor}=change;
  const effects=unfold(v.state,from,to);
  if(effects.length)v.dispatch({effects});
  v.dispatch({changes:{from,to,insert},selection:{anchor},annotations:isolateHistory.of('full'),scrollIntoView:true});
  v.focus();
  return true;
}

function step(v:EditorView,by:number,pos=v.state.selection.main.head){
  const h=v.state.field(outline).findLast(x=>x.start<=pos);
  if(!h)return false;
  const list=siblings(v.state,h);
  return move(v,h,list[list.indexOf(h)+by]);
}

function fold(v:EditorView,h:Heading){
  const from=h.body,to=h.end===v.state.doc.length?h.end:h.end-1;
  if(to<=from)return false;
  const effects=unfold(v.state,from,to);
  let folded=false;
  foldedRanges(v.state).between(from,to,(a)=>{if(a===from)folded=true});
  if(!folded)effects.push(foldEffect.of({from,to}));
  const sel=v.state.selection.main;
  v.dispatch({effects,selection:sel.to>from&&sel.from<to?{anchor:from}:undefined});
  return true;
}

// Use pointer capture so reordering also works in desktop WebViews where
// native drag and drop may be reserved for files.
function drag(e:PointerEvent,v:EditorView,h:Heading,grip:HTMLElement){
  if(e.button!==0)return;
  e.preventDefault();
  const doc=v.state.doc;
  const list=siblings(v.state,h);
  grip.setPointerCapture(e.pointerId);
  let target:Heading|undefined;
  let line:HTMLElement|null=null;
  const clear=()=>line?.classList.remove('drop-before','drop-after');
  grip.onpointermove=event=>{
    clear();
    const hit=document.elementFromPoint(event.clientX,event.clientY);
    const row=hit?.closest<HTMLElement>('.cm-h');
    const marker=row?.querySelector<HTMLElement>('[data-section]');
    target=marker&&v.dom.contains(marker)?list.find(s=>s!==h&&s.start===Number(marker.dataset.section)):undefined;
    line=target?row??null:null;
    if(target)line?.classList.add(target.start<h.start?'drop-before':'drop-after');
  };
  grip.onlostpointercapture=()=>{
    clear();
    grip.onpointermove=grip.onpointerup=grip.onlostpointercapture=null;
  };
  grip.onpointerup=()=>{
    if(v.state.doc===doc&&target)move(v,h,target);
  };
}

class Controls extends WidgetType{
  constructor(readonly h:Heading,readonly folded:boolean,readonly movable:boolean){super()}
  eq(other:Controls){return other.h===this.h&&other.folded===this.folded&&other.movable===this.movable}
  toDOM(v:EditorView){
    const group=document.createElement('span');
    group.dataset.section=String(this.h.start);
    group.className='section-tools';
    const button=(text:string,title:string)=>{
      const b=document.createElement('button');
      b.type='button';b.title=title;b.setAttribute('aria-label',title+' · '+this.h.text);
      b.textContent=text;
      b.onmousedown=e=>e.preventDefault();
      group.append(b);
      return b;
    };
    const caret=button('',this.folded?'Expand section':'Collapse section');
    caret.disabled=this.h.end<=this.h.body+1;
    caret.setAttribute('aria-expanded',String(!this.folded));
    caret.onclick=()=>fold(v,this.h);
    if(this.movable){
      const grip=button('⠿','Drag onto another heading or use Alt + Shift + ↑ / ↓');
      grip.className='grip';
      grip.onpointerdown=e=>drag(e,v,this.h,grip);
      grip.onkeydown=e=>{
        if(e.altKey&&e.shiftKey&&(e.key==='ArrowUp'||e.key==='ArrowDown')){
          e.preventDefault();e.stopPropagation();step(v,e.key==='ArrowUp'?-1:1,this.h.start);
        }
      };
    }
    return group;
  }
}

export const headingTools=[
  outline,codeFolding(),
  EditorView.decorations.compute([outline,foldState],s=>{
    const folded=new Set<number>();
    for(const r=foldedRanges(s).iter();r.value;r.next())folded.add(r.from);
    const list=s.field(outline);
    const counts=new Map<string,number>();
    const key=(h:Heading)=>h.parent+'/'+h.level;
    for(const h of list)counts.set(key(h),(counts.get(key(h))??0)+1);
    return Decoration.set(list.map(h=>Decoration.widget({
      widget:new Controls(h,folded.has(h.body),counts.get(key(h))!>1),side:-1
    }).range(h.start)));
  }),
  keymap.of([
    {key:'Alt-Shift-ArrowUp',run:v=>step(v,-1)},
    {key:'Alt-Shift-ArrowDown',run:v=>step(v,1)},
    {key:'Mod-Shift-.',run:v=>{
      const h=v.state.field(outline).findLast(x=>x.start<=v.state.selection.main.head);
      return !!h&&fold(v,h);
    }}
  ])
];

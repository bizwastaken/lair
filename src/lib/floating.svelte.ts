// Moving pop-ups about. FloatWindow is a window you can work beside; `movable` lets a dialog be dragged.
import {outside} from './floatPlace';

/** The floating window last clicked or opened. It gets the Escape key until something else is clicked. */
export const floating=$state<{front:string|null}>({front:null});
/** How to close each window that is open inside the app. */
export const floats=new Map<string,()=>void>();

const CONTROLS='button,a,input,select,textarea,label,summary,[contenteditable]';
interface Drag {move:(dx:number,dy:number,e:PointerEvent)=>void;/** `left` is true when let go outside the app. */ end?:(e:PointerEvent,left:boolean)=>void;/** Escape, or the drag was interrupted. */ cancel:()=>void}
/** Follow one press until it is let go. A press that hardly moves stays a click. */
export function follow(e:PointerEvent,drag:Drag){
  if(e.button!==0)return;
  const handle=e.currentTarget as HTMLElement,startX=e.clientX,startY=e.clientY;
  let moving=false;
  const view=()=>({w:innerWidth,h:innerHeight});
  const move=(ev:PointerEvent)=>{
    if(ev.pointerId!==e.pointerId)return;
    if(!moving){
      if(Math.hypot(ev.clientX-startX,ev.clientY-startY)<4)return;
      moving=true;
      // Keeps the drag alive when the pointer leaves the app.
      try{handle.setPointerCapture(ev.pointerId)}catch{/* The window still hears the pointer. */}
      getSelection()?.removeAllRanges();
    }
    drag.move(ev.clientX-startX,ev.clientY-startY,ev);
  };
  const stop=()=>{
    removeEventListener('pointermove',move);
    removeEventListener('pointerup',up);
    removeEventListener('pointercancel',cancel);
    removeEventListener('keydown',key,true);
  };
  const cancel=()=>{stop();if(moving)drag.cancel()};
  const up=(ev:PointerEvent)=>{
    if(ev.pointerId!==e.pointerId)return;
    stop();
    if(!moving)return;
    // Letting go also counts as a click, which would close a dialog.
    const ignore=(c:MouseEvent)=>{c.preventDefault();c.stopPropagation()};
    addEventListener('click',ignore,{capture:true,once:true});
    setTimeout(()=>removeEventListener('click',ignore,true));
    drag.end?.(ev,outside(ev.clientX,ev.clientY,view()));
  };
  const key=(k:KeyboardEvent)=>{
    if(k.key!=='Escape'||!moving)return;
    k.preventDefault();k.stopPropagation();
    cancel();
  };
  addEventListener('pointermove',move);
  addEventListener('pointerup',up);
  addEventListener('pointercancel',cancel);
  addEventListener('keydown',key,true);
}
export const onControl=(e:Event)=>!!(e.target as Element).closest(CONTROLS);

/** For a dialog with a header: drag the header to see what is behind. It opens in its usual place each time. */
export function movable(dialog:HTMLDialogElement){
  let x=0,y=0;
  const put=(nx:number,ny:number)=>{x=nx;y=ny;dialog.style.translate=x||y?x+'px '+y+'px':''};
  const down=(e:PointerEvent)=>{
    if(onControl(e)||!(e.target as Element).closest('header'))return;
    const fromX=x,fromY=y,box=dialog.getBoundingClientRect();
    follow(e,{
      move:(dx,dy)=>put(
        fromX+Math.max(-box.left,Math.min(dx,innerWidth-box.right)),
        fromY+Math.max(-box.top,Math.min(dy,innerHeight-box.bottom))),
      cancel:()=>put(fromX,fromY)
    });
  };
  const home=()=>put(0,0);
  /** Moved near an edge, it comes back inside when the app shrinks or the dialog grows. */
  const settle=()=>{
    if(!dialog.open||!x&&!y)return;
    const box=dialog.getBoundingClientRect();
    put(x+Math.max(-box.left,Math.min(0,innerWidth-box.right)),y+Math.max(-box.top,Math.min(0,innerHeight-box.bottom)));
  };
  const grown=new ResizeObserver(settle);
  grown.observe(dialog);
  addEventListener('resize',settle);
  dialog.dataset.movable='';
  dialog.addEventListener('pointerdown',down);
  dialog.addEventListener('close',home);
  return {destroy(){grown.disconnect();removeEventListener('resize',settle);dialog.removeEventListener('pointerdown',down);dialog.removeEventListener('close',home)}};
}

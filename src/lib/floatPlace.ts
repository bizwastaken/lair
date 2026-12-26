// Where a window inside Gamemaster sits. Plain sums, so they can be tested.
export interface Box {x:number;y:number;w:number;h:number}
export interface Size {w:number;h:number}
/** How much of a window always stays in reach, so it can be pulled back. */
const GRIP={x:110,y:40};
const between=(n:number,low:number,high:number)=>Math.max(low,Math.min(n,Math.max(low,high)));

/** In the middle, with some of the app showing around it. */
export function centred(usual:Size,view:Size):Box{
  const w=Math.min(usual.w,view.w-48),h=Math.min(usual.h,view.h-56);
  return {x:Math.round((view.w-w)/2),y:Math.round((view.h-h)/2),w,h};
}
/** No bigger than the app, with its title bar in reach. */
export function kept(box:Box,view:Size,least:Size):Box{
  const w=between(box.w,Math.min(least.w,view.w),view.w),h=between(box.h,Math.min(least.h,view.h),view.h);
  return {w,h,x:between(box.x,GRIP.x-w,view.w-GRIP.x),y:between(box.y,0,view.h-GRIP.y)};
}
/** Pull an edge or a corner, such as "se". The opposite side stays where it is. */
export function pulled(box:Box,edge:string,dx:number,dy:number,view:Size,least:Size):Box{
  let {x,y,w,h}=box;
  if(edge.includes('e'))w=between(w+dx,least.w,view.w-x);
  if(edge.includes('s'))h=between(h+dy,least.h,view.h-y);
  if(edge.includes('w')){const right=x+w;w=between(w-dx,least.w,right);x=right-w}
  if(edge.includes('n')){const foot=y+h;h=between(h-dy,least.h,foot);y=foot-h}
  return {x,y,w,h};
}
/** Whether the pointer has left the app, on its way to another screen. */
export const outside=(x:number,y:number,view:Size)=>x<0||y<0||x>=view.w||y>=view.h;
/** A saved place, or nothing if it can't be used. */
export function readBox(text:string|null):Box|null{
  try{
    const b=JSON.parse(text??'') as Box;
    return [b?.x,b?.y,b?.w,b?.h].every(Number.isFinite)?{x:b.x,y:b.y,w:b.w,h:b.h}:null;
  }catch{return null}
}

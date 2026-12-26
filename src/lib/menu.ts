// Where a right-click menu goes on the screen, and how the keyboard moves through it.
export interface Box { x:number; y:number; w:number; h:number }
type Room={w:number;h:number};
const GAP=8;
const keep=(v:number,size:number,room:number)=>Math.max(GAP,Math.min(v,room-size-GAP));

/** Beside the pointer, opening towards the side with room. `from` is the corner it grows out of. */
export function beside(at:{x:number;y:number},size:Room,room:Room){
  const left=at.x+size.w+GAP>room.w&&at.x-size.w>=GAP;
  const up=at.y+size.h+GAP>room.h&&at.y-size.h>=GAP;
  return {
    x:keep(left?at.x-size.w:at.x,size.w,room.w),
    y:keep(up?at.y-size.h:at.y,size.h,room.h),
    from:(left?'right ':'left ')+(up?'bottom':'top')
  };
}

/** Next to the row that opened it: right when it fits, else left, else over the menu. */
export function flyout(row:Box,size:Room,room:Room){
  const right=row.x+row.w+4,left=row.x-size.w-4;
  const flip=right+size.w+GAP>room.w&&left>=GAP;
  return {x:keep(flip?left:right,size.w,room.w),y:keep(row.y-6,size.h,room.h),from:flip?'right top':'left top'};
}

/** Whether the pointer, going from one spot to another, is on its way into the menu beside it. */
export function towards(from:{x:number;y:number},to:{x:number;y:number},menu:Box){
  const right=menu.x>=from.x,edge=right?menu.x:menu.x+menu.w;
  const gone=right?to.x-from.x:from.x-to.x,left=right?edge-from.x:from.x-edge;
  if(gone<=0||left<=0)return false;
  // Where it reaches the menu's edge if it carries on in the same line.
  const y=from.y+(to.y-from.y)*left/gone;
  return y>=menu.y-GAP&&y<=menu.y+menu.h+GAP;
}

/** The next row that can be chosen, going round at the ends. */
export function step(usable:boolean[],from:number,by:1|-1){
  const n=usable.length;
  for(let k=1,i=from<0&&by<0?0:from;k<=n;k++){
    i=((i+by)%n+n)%n;
    if(usable[i])return i;
  }
  return -1;
}

/** The next row starting with a typed letter. */
export function byLetter(labels:(string|undefined)[],from:number,key:string){
  const n=labels.length,want=key.toLowerCase();
  for(let k=1;k<=n;k++){
    const i=(from+k+n)%n;
    if(labels[i]?.toLowerCase().startsWith(want))return i;
  }
  return -1;
}

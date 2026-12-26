// How large the whole app is drawn. The layouts were made on a 27-inch 2560 × 1440 screen, and
// a laptop has far less room for the same sizes, so on a smaller screen everything is drawn smaller.
/** The player screen's window title. That window is measured against the TV, so it is never resized with the rest. */
export const TV_TITLE='Player screen · Gamemaster';
export const SIZES=[70,75,80,85,90,95,100,110,125,150] as const;
export type SizeChoice='auto'|typeof SIZES[number];
/** The least room, in unscaled pixels, that shows every layout as designed. */
const ROOM={width:1700,height:960};

/** The size, in percent, that suits a screen. `density` is the display scaling set in Windows, 1.5 for 150%. */
export function sizeFor(width:number,height:number,density:number){
  if(!(width>0&&height>0))return 100;
  const share=Math.sqrt(width*height/(ROOM.width*ROOM.height));
  // Text needs enough real pixels to stay sharp, so a low-density screen is not shrunk as far.
  const least=density>=1.25?80:90;
  return Math.max(least,Math.min(100,Math.round(share*20)*5));
}
export const readChoice=(raw:string|null):SizeChoice=>SIZES.find(s=>String(s)===raw)??'auto';
/** The next size up or down from the one on screen. */
export function step(now:number,by:1|-1){
  return by>0?SIZES.find(s=>s>now)??SIZES.at(-1)!:SIZES.findLast(s=>s<now)??SIZES[0];
}

/** A place on screen that falls on whole pixels, so what is slid there stays sharp. */
export const onPixel=(n:number)=>{
  const fine=globalThis.devicePixelRatio||1;
  return Math.round(n*fine)/fine;
};

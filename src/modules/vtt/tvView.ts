import type {Point} from './scene';

export interface TvSetup {
  /** Screen diagonal in inches. */ diagonal:number;
  /** Width of one map square on the table, in millimetres. */ square:number;
  /** Correction from the on-screen ruler. */ calibration:number;
  mode:'full'|'real'; rotation:number; dim:number;
  /** Which defaults it was saved under. */ v?:number;
  /** Which way a picture or handout faces, in degrees. Separate from the map. */ cardTurn:number;
  /** Grid lines on the TV. */ grid:boolean;
}
export const defaultSetup=():TvSetup=>({v:2,diagonal:55,square:25.4,calibration:1,mode:'full',rotation:0,dim:0,cardTurn:0,grid:true});
/** What was saved on this device. An untouched 43 inches was the old default, not a choice. */
export function readSetup(saved:Partial<TvSetup>):TvSetup{
  const old=!saved.v&&saved.diagonal===43&&(saved.calibration??1)===1;
  return {...defaultSetup(),...saved,...(old&&{diagonal:55}),v:2};
}

/** CSS pixels in one real inch of the screen. */
export function pixelsPerInch(screen:{width:number;height:number},setup:TvSetup){
  return Math.hypot(screen.width,screen.height)/setup.diagonal*setup.calibration;
}

/** The part of the map the TV shows, before it is turned. */
export function tvBox(setup:TvSetup,window:{width:number;height:number},screen:{width:number;height:number},columns:number,height:number,center?:Point){
  const turned=setup.rotation%180!==0;
  if(setup.mode==='full')return {center:{x:600,y:height/2},width:turned?height:1200,height:turned?1200:height};
  const units=1200/columns/(pixelsPerInch(screen,setup)*setup.square/25.4);
  return {center:center??{x:600,y:height/2},width:window.width*units,height:window.height*units};
}

/** Whole map squares that fit on the TV at mini scale. A 55-inch TV is 47.94 by 26.97 inches, which counts as 48 by 27. */
export function squaresShown(setup:TvSetup,window:{width:number;height:number},screen:{width:number;height:number}){
  const cell=pixelsPerInch(screen,setup)*setup.square/25.4;
  const [across,down]=[window.width,window.height].map(px=>Math.floor(px/cell+.1));
  return setup.rotation%180?{across:down,down:across}:{across,down};
}

/** How far you can zoom out: the map ends up a sixth of the view, with room all round it. */
export const zoomRange={min:1/6,max:10,fit:.94} as const;
/** Zoom keeping one spot still. The middle of the view stays over the map, so it can't be lost. */
export function camera(zoom:number,pan:Point,height:number){
  const hold=(at:number,half:number,limit:number)=>Math.max(0,Math.min(limit,at+half))-half;
  return {x:hold(pan.x,600/zoom,1200),y:hold(pan.y,height/2/zoom,height)};
}

/** Move the TV's view toward a spot by whole squares, so minis on the glass still stand on squares. */
export function slideView(from:Point,to:Point,size:number,height:number):Point{
  function axis(from:number,to:number,limit:number){
    const least=Math.ceil(-from/size-1e-9),most=Math.floor((limit-from)/size+1e-9);
    return from+size*Math.max(least,Math.min(most,Math.round((to-from)/size)));
  }
  return {x:axis(from.x,to.x,1200),y:axis(from.y,to.y,height)};
}

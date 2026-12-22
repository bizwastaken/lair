import type {Point} from './scene';

export interface TvSetup {
  /** Screen diagonal in inches. */ diagonal:number;
  /** Width of one map square on the table, in millimetres. */ square:number;
  /** Correction from the on-screen ruler. */ calibration:number;
  mode:'full'|'real'; rotation:number; dim:number;
  /** Which way a picture or handout faces, in degrees. Separate from the map. */ cardTurn:number;
}
export const defaultSetup=():TvSetup=>({diagonal:43,square:25.4,calibration:1,mode:'full',rotation:0,dim:0,cardTurn:0});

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

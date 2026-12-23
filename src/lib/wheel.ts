export type Choice={label:string;on?:boolean;run?:()=>void;sub?:Choice[]};
/** Normalise mouse notches and trackpad gestures, capping large device spikes. */
export function zoomFactor(e:Pick<WheelEvent,'deltaMode'|'deltaY'|'ctrlKey'>,speed:number){
  const pixels=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?100:1);
  const change=pixels*(e.ctrlKey?.01:.0015)*speed;
  return Math.exp(-Math.max(-.45,Math.min(.45,change)));
}
export const rings={inner:[46,108],size:110} as const;
const point=(r:number,turn:number)=>{
  const a=(turn-.25)*2*Math.PI;
  return {x:r*Math.cos(a),y:r*Math.sin(a)};
};
/** A slice between two turns, where 0 is straight up and 1 is all the way round. */
export function slice(from:number,to:number,[near,far]:readonly [number,number],centre=0){
  const f=(r:number,t:number)=>{const p=point(r,t);return (p.x+centre).toFixed(2)+' '+(p.y+centre).toFixed(2)};
  const big=to-from>.5?1:0;
  return `M${f(near,from)}L${f(far,from)}A${far} ${far} 0 ${big} 1 ${f(far,to)}L${f(near,to)}A${near} ${near} 0 ${big} 0 ${f(near,from)}Z`;
}
export const middle=(from:number,to:number,[near,far]:readonly [number,number])=>point((near+far)/2,(from+to)/2);
/** Keep the whole wheel in view, shrinking it only when the space is smaller than the wheel. */
export function seat(at:{x:number;y:number},room:{w:number;h:number}){
  const scale=Math.min(1,room.w/(2*rings.size+16),room.h/(2*rings.size+80));
  const r=(rings.size+8)*scale;
  const hold=(v:number,max:number)=>Math.max(r,Math.min(max-r,v));
  return {x:hold(at.x,room.w),y:Math.max(r+32*scale,Math.min(room.h-r-32*scale,at.y)),scale};
}

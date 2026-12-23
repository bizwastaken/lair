/** One word on the wheel. With `sub`, pointing at it fans out more; choosing it runs `run`, if it has one. */
export type Choice={label:string;on?:boolean;run?:()=>void;sub?:Choice[]};
export const rings={hub:44,inner:[50,124],outer:[130,192],size:196} as const;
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
/** The outer ring opens round the word it belongs to. */
export function fan(index:number,count:number,children:number){
  const each=.075,start=index/count-children*each/2;
  return Array.from({length:children},(_,i)=>[start+i*each,start+(i+1)*each] as [number,number]);
}
/** Keep the whole wheel in view, shrinking it only when the space is smaller than the wheel. */
export function seat(at:{x:number;y:number},room:{w:number;h:number}){
  const scale=Math.min(1,room.w/(2*rings.size+16),room.h/(2*rings.size+16));
  const r=(rings.size+8)*scale;
  const hold=(v:number,max:number)=>Math.max(r,Math.min(max-r,v));
  return {x:hold(at.x,room.w),y:hold(at.y,room.h),scale};
}

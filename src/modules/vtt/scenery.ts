// What lies behind a battlemap, blurred. The paintings come with the app.
export const sceneries={
  valley:['Green valley','empire-arcadia'],forest:['Pine forest','pine-forest'],lake:['Mountain lake','sierra'],castle:['Castle hills','departure'],
  autumn:['Autumn abbey','return'],city:['Bright city','architects-dream'],ruin:['Burning city','empire-destruction'],wilds:['Red twilight','twilight'],
} as const;
export type Painted=keyof typeof sceneries;
/** `own` is a picture kept with the map, `map` the map's own colours on parchment. */
export type Scenery=Painted|'own'|'map';
export const ownKey=(battlemap:string)=>'scenery.'+battlemap;
/** The picture to blur, or '' for parchment. A map whose own picture is gone falls back to the valley. */
export function sceneryPicture(kind:string,own?:unknown){
  if(kind==='map')return '';
  if(kind==='own'&&typeof own==='string'&&own)return own;
  return '/art/'+paintingOf(kind)+'.jpg';
}
const paintingOf=(kind:string)=>(sceneries[kind as Painted]??sceneries.valley)[1];
/** A small copy to choose from in the settings. */
export const sceneryThumb=(kind:string)=>'/art/small/'+paintingOf(kind)+'.webp';

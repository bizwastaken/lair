import {mapStill} from '../../lib/mapFile';
import {groundOf,groundPath} from './grounds';
/** Where a battlemap's picture is, whether it is the DM's own or a ground that comes with the app. A moving map gives its still. */
export function mapPicture(image?:string|null){
  const kind=groundOf(image??undefined);
  return kind?groundPath(kind,location.href):mapStill(image);
}

const small=new Map<string,Promise<string>>();
let queue:Promise<unknown>=Promise.resolve();
/** A small copy for the library. Battlemaps are large, so they are read one at a time and only once. */
export function thumb(map:{id:string;image:string}){
  const key=map.id+map.image.length+map.image.slice(-40);
  let made=small.get(key);
  if(!made){
    made=queue.then(()=>shrink(mapPicture(map.image)));
    queue=made;small.set(key,made);
  }
  return made;
}
async function shrink(src:string){
  try{
    const img=new Image();img.crossOrigin='anonymous';img.src=src;await img.decode();
    const w=400,h=258,c=document.createElement('canvas');c.width=w;c.height=h;
    const k=Math.max(w/img.naturalWidth,h/img.naturalHeight),ctx=c.getContext('2d')!;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(img,(w-img.naturalWidth*k)/2,(h-img.naturalHeight*k)/2,img.naturalWidth*k,img.naturalHeight*k);
    return c.toDataURL('image/webp',.82);
  }catch{return src}
}

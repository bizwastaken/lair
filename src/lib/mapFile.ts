// Choosing and reading a map's picture, whether it moves or not.
import {app} from './store.svelte';
import {api} from './api';
import {pickFiles,readPicture,type Picture} from './image';
import {animated,fussy,isFilm,isMoving,mapFiles} from './moving';

/** A picture of the map that stays still: its own picture, or the one kept beside a moving map. */
export const mapStill=(image?:string|null)=>app.asset(isMoving(image)?api.mapStill(image!):image);

const webp=(c:HTMLCanvasElement)=>new Promise<Blob>((done,fail)=>c.toBlob(b=>b?done(b):fail(new Error('No picture')),'image/webp',.86));
/** One frame of a video, no larger than `max` px on its longest side. */
async function frame(file:File,max:number){
  const video=document.createElement('video'),url=URL.createObjectURL(file);
  const heard=(name:string)=>new Promise<void>((done,fail)=>{
    const slow=setTimeout(()=>fail(new Error('Too slow')),30000);
    video.addEventListener(name,()=>{clearTimeout(slow);done()},{once:true});
    video.addEventListener('error',()=>{clearTimeout(slow);fail(new Error('Cannot play'))},{once:true});
  });
  try{
    video.muted=video.playsInline=true;video.preload='auto';
    const loaded=heard('loadeddata');
    video.src=url;
    await loaded;
    if(!video.videoWidth)throw new Error('No picture');
    // A moment in: some videos have nothing to show until they have moved.
    const moved=heard('seeked');
    video.currentTime=Math.min(.1,(video.duration||0)/2);
    await moved;
    const scale=Math.min(1,max/Math.max(video.videoWidth,video.videoHeight)),c=document.createElement('canvas');
    c.width=Math.round(video.videoWidth*scale);c.height=Math.round(video.videoHeight*scale);
    c.getContext('2d')!.drawImage(video,0,0,c.width,c.height);
    return {still:await webp(c),width:video.videoWidth,height:video.videoHeight};
  }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
}
const bytes=async(part:Blob)=>new Uint8Array(await part.arrayBuffer());

/** Read a file chosen for a map. `url` is what to save as its image. Says plainly when it can't be used. */
export async function readMap(file:File,max=4096):Promise<Picture|undefined>{
  const film=isFilm(file.name)||file.type.startsWith('video/'),world=app.worldPath;
  let read;
  try{
    if(film)read=await frame(file,max);
    else{
      const picture=await readPicture(file,max);
      if(!/gif|webp|png|avif/i.test(file.type+file.name)||!animated(await bytes(file)))return picture;
      read={still:await (await fetch(picture.url)).blob(),width:picture.width,height:picture.height};
    }
  }catch{
    app.notify('Gamemaster can’t open “'+file.name+'”. '+(film?'Save it as an MP4 (H.264) video':'Save it as a PNG, JPG or WebP picture')+' and try again.','error');
    return;
  }
  try{
    if(file.size>4e7)app.notify('Copying “'+file.name+'” into your campaign. Large videos can take a minute.');
    const url=await api.addMapFile(file,read.still);
    if(world!==app.worldPath)return;
    if(film&&(fussy(await bytes(file.slice(0,2<<20)))||fussy(await bytes(file.slice(-(4<<20))))))
      app.notify('“'+file.name+'” plays here but may stay still on another computer. MP4 (H.264) videos play on both Windows and Mac.');
    return {url,name:file.name,width:read.width,height:read.height};
  }catch{app.notify('Could not copy “'+file.name+'” into your campaign. Check available storage.','error')}
}
export const pickMapFiles=(multiple=true)=>pickFiles(multiple,mapFiles);
/** Ask for one map picture or video. Null when none was chosen or it can't be used. */
export async function pickMap():Promise<string|null>{
  const [file]=await pickMapFiles(false);
  return file?(await readMap(file))?.url??null:null;
}

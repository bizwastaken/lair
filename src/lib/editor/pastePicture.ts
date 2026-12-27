import {readPicture} from '../image.ts';
import {animated} from '../moving.ts';

/** Pictures in what was pasted. Text copied from a document can bring a picture of itself, so text comes first. */
export function pastedPictures(data:DataTransfer|null):File[]{
  if(!data||data.getData('text/plain').trim())return [];
  return [...data.files].filter(f=>f.type.startsWith('image/'));
}

/** What to insert so each picture has a line to itself, which is where pictures are shown. */
export function pictureLines(paths:string[],before:string,after:string):string {
  // Inside a list, quote or callout the picture stays in it.
  const lead=/^\s*(?:>\s*|[-*+]\s+(?:\[.\]\s+)?|\d+[.)]\s+)*$/.test(before);
  const quote=/^\s*(?:>\s*)+/.exec(before)?.[0]??'';
  const gap='\n'+(quote||'\n')+(quote?'\n'+quote:'');
  const text=paths.map(p=>`![[${p}]]`).join(gap);
  return (lead?'':gap)+text+(after.trim()?gap:'\n'+quote);
}

/** Copied pictures are nearly always called "image", which says nothing. */
export const pictureName=(name:string,day=new Date())=>{
  const stem=name.replace(/\.\w+$/,'').trim();
  return stem&&!/^image( ?\(?\d+\)?)?$/i.test(stem)?stem:`Picture ${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`;
};

/** A picture ready to keep: moving ones as they are, others scaled to fit a page. */
export async function preparePicture(file:File):Promise<{name:string;blob:Blob}>{
  const name=pictureName(file.name);
  const kind=/^image\/(gif|webp|png)$/.exec(file.type)?.[1];
  if(kind&&animated(new Uint8Array(await file.arrayBuffer())))return {name:name+'.'+kind,blob:file};
  const {url}=await readPicture(file,2000);
  const [,type,data]=/^data:(image\/\w+);base64,(.*)$/s.exec(url)!;
  return {name:name+'.'+type.slice(6),blob:new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type})};
}

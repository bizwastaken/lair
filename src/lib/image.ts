export interface Picture{url:string;name:string;width:number;height:number}

function load(file:File):Promise<HTMLImageElement>{
  return new Promise((resolve,reject)=>{
    const img=new Image(),url=URL.createObjectURL(file);
    img.onload=()=>resolve(img);
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Invalid image'))};
    img.src=url;
  });
}
/** Read any picture the app can show, whatever its size or shape, scaled down to `max` px on its longest side. */
export async function readPicture(file:File,max=1800):Promise<Picture>{
  const img=await load(file);
  try{
    const vector=/svg/i.test(file.type)||/\.svg$/i.test(file.name),long=Math.max(img.width,img.height);
    if(!long)throw new Error('Invalid image');
    // A drawing without a fixed size is as sharp as it is asked to be. A picture is never blown up.
    const most=vector?max/long:Math.min(1,max/long);
    // A very large picture can be too much for the computer at once, so try again smaller.
    for(const share of [1,.7,.45]){
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(img.width*most*share));
      c.height=Math.max(1,Math.round(img.height*most*share));
      const ctx=c.getContext('2d');
      if(!ctx)continue;
      ctx.imageSmoothingQuality='high';
      try{ctx.drawImage(img,0,0,c.width,c.height)}catch{continue}
      const url=c.toDataURL('image/webp',.86);
      if(url.length>100&&url.startsWith('data:image/'))return {url,name:file.name,width:c.width,height:c.height};
    }
    throw new Error('Invalid image');
  }finally{URL.revokeObjectURL(img.src)}
}
/** Read an image file, scale it down to `max` px on its longest side, and return a JPEG/WebP data URL. */
export const fileToDataUrl=(file:File,max=1800):Promise<string>=>readPicture(file,max).then(p=>p.url);

/** Ask for pictures. Empty when none were chosen. */
export function pickFiles(multiple=true,accept='image/*'):Promise<File[]>{
  return new Promise(resolve=>{
    const input=document.createElement('input');
    input.type='file';
    input.accept=accept;
    input.multiple=multiple;
    input.oncancel=()=>resolve([]);
    input.onchange=()=>resolve([...input.files??[]]);
    input.click();
  });
}
/** Ask for one picture. Null when none was chosen. */
export const pickFile=():Promise<File|null>=>pickFiles(false).then(files=>files[0]??null);
export async function pickImage(max?:number):Promise<string|null>{
  const file=await pickFile();
  return file?fileToDataUrl(file,max).catch(()=>null):null;
}

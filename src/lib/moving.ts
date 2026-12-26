// Maps that move: videos, GIFs and other animated pictures. They are files in `<world>/moving-maps`
// with a still picture beside them. Every other map's picture is saved as text in the world itself.

/** Does this map image move? In the browser preview it is only a blob address. */
export const isMoving=(image?:string|null)=>!!image&&/^(moving-maps\/|blob:)/.test(image);
/** Is it played as a video, rather than shown as a picture? */
export const isFilm=(name:string)=>/\.(mp4|m4v|webm|mov)$/i.test(name);
/** What a file picker offers when choosing a map. */
export const mapFiles='image/*,video/mp4,video/webm,video/quicktime,.mp4,.m4v,.webm,.mov';
export const canBeMap=(file:{type:string;name:string})=>file.type.startsWith('image/')||isFilm(file.name);

const text=(bytes:Uint8Array,at:number,length=4)=>String.fromCharCode(...bytes.subarray(at,at+length));
function find(bytes:Uint8Array,word:string,from=0){
  for(let at=bytes.indexOf(word.charCodeAt(0),from);at>=0;at=bytes.indexOf(word.charCodeAt(0),at+1))if(text(bytes,at,word.length)===word)return at;
  return -1;
}
/** Whether a picture has more than one frame. A GIF with one frame is only a picture. */
export function animated(bytes:Uint8Array):boolean{
  if(text(bytes,0,3)==='GIF'){
    let frames=0;
    for(let at=bytes.indexOf(0x21);at>=0;at=bytes.indexOf(0x21,at+1)){
      // The block before each frame: 00 21 F9 04, four bytes, 00.
      if(bytes[at-1]===0&&bytes[at+1]===0xf9&&bytes[at+2]===4&&bytes[at+7]===0&&++frames>1)return true;
    }
    return false;
  }
  if(text(bytes,0)==='RIFF'&&text(bytes,8)==='WEBP')return text(bytes,12)==='VP8X'&&!!(bytes[20]&2);
  if(text(bytes,1,3)==='PNG'){
    const art=find(bytes,'IDAT'),motion=find(bytes,'acTL');
    return motion>0&&motion<art;
  }
  return text(bytes,4)==='ftyp'&&text(bytes,8)==='avis';
}
/** Video that plays on some computers only: HEVC needs an extra on Windows, AV1 needs a recent Mac. Reads the start or end of the file. */
export function fussy(bytes:Uint8Array):boolean{
  // Matroska and WebM name it in plain words.
  if(bytes[0]===0x1a&&bytes[1]===0x45)return find(bytes.subarray(0,1<<16),'V_AV1')>0||find(bytes.subarray(0,1<<16),'V_MPEGH')>0;
  // In MP4 and MOV the name follows its box's size and is followed by six empty bytes.
  for(const name of ['hvc1','hev1','av01','dvh1','dvhe'])for(let at=find(bytes,name);at>=0;at=find(bytes,name,at+1))
    if(at>=4&&!bytes[at-4]&&!bytes[at-3]&&bytes.subarray(at+4,at+10).every(b=>!b)&&at+10<=bytes.length)return true;
  return false;
}

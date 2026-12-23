// Plain grounds to fight on when there is no map picture. They come with the app and are kept by name, not copied.
export const grounds={grass:['Grass','leaf'],snow:['Snow','snowflake'],rock:['Rock','mountain']} as const;
export type Ground=keyof typeof grounds;
export const groundImage=(kind:Ground)=>'ground:'+kind;
/** Which ground a battlemap uses, if it uses one. */
export function groundOf(image?:string):Ground|undefined{
  const kind=image?.startsWith('ground:')?image.slice(7):'';
  return Object.hasOwn(grounds,kind)?kind as Ground:undefined;
}
/** Where the ground's picture is. The player screen is a window of its own, so the address is a full one. */
export const groundPath=(kind:Ground,base:string)=>new URL('/ground/'+kind+'.webp',base).href;

/** Names for a new battlemap: what the file is called, tidied, and never twice the same. */
export function mapName(file:string,taken:string[]){
  const plain=file.replace(/\.[a-z0-9]+$/i,'').replace(/[[({]?\b\d{1,3}\s*[x×]\s*\d{1,3}\b[\])}]?/gi,' ').replace(/[_\s-]+/g,' ').trim();
  const name=/^(image|img|picture|screenshot|untitled|download)?[\s\d()]*$/i.test(plain)?'Battlemap':plain[0].toUpperCase()+plain.slice(1,60);
  if(name!=='Battlemap'&&!taken.includes(name))return name;
  let n=name==='Battlemap'?1:2;
  while(taken.includes(name+' '+n))n++;
  return name+' '+n;
}
/** Map makers often put the squares in the file name, like "Crypt 30x20". Only believed when it fits the picture's shape. */
export function squaresIn(file:string,width:number,height:number):number|undefined{
  const found=/(?:^|[^\d])(\d{1,3})\s*[x×]\s*(\d{1,3})(?!\d)/i.exec(file);
  if(!found||!width||!height)return;
  const across=+found[1],down=+found[2];
  if(across<2||across>200||down<2)return;
  return Math.abs(across/down/(width/height)-1)<.04?across:undefined;
}

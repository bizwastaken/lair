// How the front of a book is lettered: the `coverText` setting inside each world.
// Everything is optional, so a book nobody has touched gets the defaults.
export const COVER_FONTS=[
  {id:'book',name:'Book',css:"'Newsreader Variable',Georgia,serif"},
  {id:'carved',name:'Carved',css:"'Cinzel Variable',serif"},
  {id:'print',name:'Old print',css:"'IM Fell English',serif"},
  {id:'blackletter',name:'Blackletter',css:"'UnifrakturCook',serif"},
  {id:'uncial',name:'Uncial',css:"'Uncial Antiqua',serif"},
  {id:'storybook',name:'Storybook',css:"'Almendra',serif"},
  {id:'script',name:'Script',css:"'Great Vibes',cursive"},
  {id:'hand',name:'Handwritten',css:"'Caveat Variable',cursive"},
  {id:'typewriter',name:'Typewriter',css:"'Special Elite',monospace"},
  {id:'western',name:'Western',css:"'Rye',serif"},
  {id:'horror',name:'Horror',css:"'Creepster',fantasy"},
  {id:'future',name:'Future',css:"'Orbitron Variable',sans-serif"},
  {id:'plain',name:'Plain',css:"'Inter Variable',sans-serif"},
] as const;
export const ALIGNS=['left','center','right'] as const;
export const BEHINDS=[{id:'none',name:'Nothing'},{id:'shadow',name:'Shadow'},{id:'outline',name:'Outline'},{id:'band',name:'Band'},{id:'plate',name:'Plate'}] as const;
export const BORDERS=[{id:'none',name:'None'},{id:'line',name:'Line'},{id:'double',name:'Double'}] as const;

export interface CoverDesign {
  /** The words on the front. Empty uses the book's name. */
  text:string; showText:boolean;
  /** The line under the title. Empty uses the kind of book. */
  small:string; showSmall:boolean;
  font:string; ownFont:string; size:number; smallSize:number; bold:boolean; italic:boolean; caps:boolean;
  spacing:number; line:number; align:typeof ALIGNS[number];
  /** Where the words sit, as a percentage of the free space. */
  x:number; y:number;
  color:string; behind:typeof BEHINDS[number]['id']; behindColor:string;
  border:typeof BORDERS[number]['id'];
  /** Lettering on the spine. Empty is cream. */
  spineColor:string;
  dim:number; zoom:number; px:number; py:number;
}
export const PLAIN_COVER:CoverDesign={
  text:'',showText:true,small:'',showSmall:true,
  font:'book',ownFont:'',size:100,smallSize:100,bold:true,italic:false,caps:false,spacing:0,line:105,align:'center',
  x:50,y:88,color:'#fff6e4',behind:'shadow',behindColor:'',border:'none',spineColor:'',dim:10,zoom:100,px:50,py:50,
};
/** The least and most each number can be. */
export const LIMITS={size:[40,260],smallSize:[50,250],spacing:[-8,40],line:[75,180],x:[0,100],y:[0,100],dim:[0,85],zoom:[100,300],px:[0,100],py:[0,100]} as const;

const hex=(v:unknown,other:string)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:other;
const among=<T extends string>(v:unknown,list:readonly T[],other:T)=>list.includes(v as T)?v as T:other;
/** Read a saved design, ignoring anything it shouldn't hold. */
export function coverDesign(raw:unknown):CoverDesign{
  const v=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>;
  const d={...PLAIN_COVER};
  for(const key of ['showText','showSmall','bold','italic','caps'] as const)if(typeof v[key]==='boolean')d[key]=v[key];
  for(const key of ['text','small','ownFont'] as const)if(typeof v[key]==='string')d[key]=v[key].slice(0,200);
  for(const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]){
    const n=v[key];
    if(typeof n==='number'&&Number.isFinite(n))d[key]=Math.max(LIMITS[key][0],Math.min(LIMITS[key][1],n));
  }
  d.font=among(v.font,[...COVER_FONTS.map(f=>f.id),'own'],d.font);
  d.align=among(v.align,ALIGNS,d.align);
  d.behind=among(v.behind,BEHINDS.map(b=>b.id),d.behind);
  d.border=among(v.border,BORDERS.map(b=>b.id),d.border);
  d.color=hex(v.color,d.color);d.behindColor=hex(v.behindColor,'');d.spineColor=hex(v.spineColor,'');
  return d;
}
/** A CSS font list. A font of the DM's own is any name installed on this computer. */
export function fontOf(d:CoverDesign){
  const own=d.ownFont.replace(/["'\\;{}<>]/g,'').trim();
  if(d.font==='own'&&own)return `"${own}",${COVER_FONTS[0].css}`;
  return (COVER_FONTS.find(f=>f.id===d.font)??COVER_FONTS[0]).css;
}
/** Capitals and the broad fonts take more room for the same words. */
const broad=(d:CoverDesign)=>(d.caps?1.2:1)*({carved:1.2,uncial:1.15,western:1.15,future:1.25,typewriter:1.1}[d.font]??1);
/** Title size as a share of the cover's width: large for short names, and small enough that the longest word fits. */
export function titleShare(text:string,d:CoverDesign=PLAIN_COVER){
  const word=Math.max(1,...text.split(/\s+/).map(w=>w.length));
  const all=text.length<=12?.17:text.length<=24?.145:text.length<=40?.12:.1;
  return Math.max(.05,Math.min(all,1.35/word)/broad(d));
}
/** Spine lettering as a share of the cover's width. A name too long for one line takes two, where the spine is thick enough. */
export function spineShare(name:string,kind:'campaign'|'adventure'|'oneshot',d:CoverDesign=PLAIN_COVER){
  const [most,two]={campaign:[.13,.1],adventure:[.11,.085],oneshot:[.09,0]}[kind];
  // The lettering may run 78% of a height of 1.42 widths, and a letter is about half as wide as it is tall.
  const one=1.1/(Math.max(1,name.length)*.55*broad(d));
  return Math.max(.062,one>=two?Math.min(most,one):Math.min(two,one*1.8));
}

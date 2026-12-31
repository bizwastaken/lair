// Every creation is a book on the shelf: a campaign, a mini adventure or a one-shot.
// The kind is the `kind` setting inside each world. Worlds made before it are campaigns.
import type {Settings} from './types';

export type Kind='campaign'|'adventure'|'oneshot';
export const KINDS:{id:Kind;name:string;text:string}[]=[
  {id:'campaign',name:'Campaign',text:'Many sessions, with every tool.'},
  {id:'adventure',name:'Mini adventure',text:'A few sessions, with a shorter dashboard and sidebar.'},
  {id:'oneshot',name:'One-shot',text:'A single adventure to play in one evening.'},
];
// Keep the original kind available when reopening older books.
export const NEW_KINDS=KINDS.filter(k=>k.id!=='adventure');
export const kindOf=(settings:Settings):Kind=>KINDS.find(k=>k.id===settings.kind)?.id??'campaign';
export const kindName=(kind:Kind)=>KINDS.find(k=>k.id===kind)!.name;

/** Core modules a shorter book starts without, until the DM chooses their own in Settings. */
const NOT_NEEDED:Record<Kind,string[]>={
  campaign:[],
  adventure:['timeline','webs','boards','timer'],
  oneshot:['cartography','timeline','webs','boards','threads','shops'],
};
export const modulesWithout=(kind:Kind)=>NOT_NEEDED[kind];

/** The World Encyclopedia. One evening doesn't need it, so a one-shot leaves it out until the DM shows it. */
export const ENCYCLOPEDIA=['location','character','item','creature','faction','event','lore','ecology','species'];
/** Note groups a shorter book lists while they are empty. Any other group is listed once it has a note. */
const GROUPS:Record<Kind,string[]|null>={
  campaign:null,
  adventure:['character','location','item','creature','quest','session'],
  oneshot:['session'],
};
export const listsGroup=(kind:Kind,key:string,notes:number)=>
  !(kind==='oneshot'&&ENCYCLOPEDIA.includes(key))&&(!!notes||!GROUPS[kind]||GROUPS[kind].includes(key));

/** Cover leathers, as --leather-* in app.css. */
export const LEATHERS=['oxblood','forest','navy','umber','plum','slate'] as const;
export type Leather=typeof LEATHERS[number];
const PICTURES=['sierra','return','twilight','pine-forest','empire-arcadia','architects-dream','departure','empire-destruction'];
const pick=(name:string)=>[...name].reduce((n,c)=>(n*31+c.codePointAt(0)!)>>>0,7);
/** The chosen leather, or one that stays the same for this name. */
export const leatherOf=(settings:Settings,name:string):Leather=>
  LEATHERS.find(l=>l===settings.leather)??LEATHERS[pick(name)%LEATHERS.length];
/** The picture on the cover: its own, then the campaign banner, then a painting. */
export function coverOf(settings:Settings,name:string,asset:(path:string)=>string){
  const own=String(settings.cover||settings.banner||'');
  if(!own)return '/art/'+PICTURES[Math.floor(pick(name)/7)%PICTURES.length]+'.jpg';
  return /^(data:|https?:|blob:|asset:)/.test(own)?own:asset(own);
}

export type CampaignAction='rename'|'delete'|'restore';
export interface Book {folder:string;found:boolean;settings:Settings;deleted?:boolean}
export const folderName=(path:string)=>path.split(/[\\/]/).filter(Boolean).pop()??path;
export const titleOf=(book:Book)=>String(book.settings.name||'')||folderName(book.folder);

/** Where a new book goes: beside the last one, in a folder named after it. Null when there is no other book. */
export function besideOthers(recent:string[]):string|null{
  const parent=/^(.*[^\\/:])[\\/]+[^\\/]+[\\/]*$/.exec(recent[0]??'')?.[1];
  return parent??null;
}
/** A folder name Windows, macOS and Linux all accept. */
export function safeFolder(name:string){
  const safe=name.normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'').slice(0,60).trim();
  if(/^(con|prn|aux|nul|conin\$|conout\$|com\d|lpt\d)(\.|$)/i.test(safe))return safe.includes('.')?'_'+safe:safe+' book';
  return /^deleted campaigns$/i.test(safe)?safe+' book':safe||'New book';
}
export const joinPath=(parent:string,name:string)=>parent.replace(/[\\/]+$/,'')+(parent.includes('\\')?'\\':'/')+name;

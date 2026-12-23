// Gathers what a wiki shares from the campaign and turns it into something players can read.
// Only the ticked parts are ever read into it, so a file can't carry more than the preview shows.
import {app} from '../store.svelte';
import {api} from '../api';
import {render} from '../markdown';
import {allFields} from '../props/fields';
import {linkTitle} from '../links';
import {landmark} from '../maps/atlas';
import {finishes,mapLook} from '../maps/cartography';
import {playerMap} from '../maps/playerMap';
import {coverOf} from '../books';
import {fmtLong,parseDate} from '../calendar';
import type {MapPin,Page} from '../types';
import {chapterAt,chapterKey,inOrder,typeKeys} from './world';
import {namesGivenAway,partsOf,sharedBody,withoutEmbeds,withoutPrep,type Entry,type Guide,type Look} from './guide';
import type {BookData,Chapter,Shown} from './layout';
import newsreader from '@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2?url';
import newsreaderItalic from '@fontsource-variable/newsreader/files/newsreader-latin-wght-italic.woff2?url';
import cinzel from '@fontsource-variable/cinzel/files/cinzel-latin-wght-normal.woff2?url';
import fell from '@fontsource/im-fell-english/files/im-fell-english-latin-400-normal.woff2?url';
import fellItalic from '@fontsource/im-fell-english/files/im-fell-english-latin-400-italic.woff2?url';
import grenze from '@fontsource-variable/grenze-gotisch/files/grenze-gotisch-latin-wght-normal.woff2?url';

type Face=[family:string,url:string,style:string,weight:string];
const NEWS:Face[]=[['Newsreader Variable',newsreader,'normal','200 800'],['Newsreader Variable',newsreaderItalic,'italic','200 800']];
const FACES:Record<Look,Face[]>={
  sourcebook:[...NEWS,['Cinzel Variable',cinzel,'normal','400 900']],
  chronicle:[['IM Fell English',fell,'normal','400'],['IM Fell English',fellItalic,'italic','400'],['Grenze Gotisch Variable',grenze,'normal','100 900']],
  plain:NEWS,
};
const kept=new Map<string,Promise<string>>();
const once=(key:string,make:()=>Promise<string>)=>{
  let value=kept.get(key);
  // A picture that failed once may be back the next time.
  if(!value){value=make();kept.set(key,value);value.catch(()=>kept.delete(key))}
  return value;
};
const dataUrl=(blob:Blob)=>new Promise<string>((done,fail)=>{const r=new FileReader();r.onload=()=>done(String(r.result));r.onerror=()=>fail(r.error);r.readAsDataURL(blob)});
const fontsOf=async(look:Look)=>(await Promise.all(FACES[look].map(async([family,url,style,weight])=>
  `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};src:url(${await once(url,async()=>dataUrl(await (await fetch(url)).blob()))}) format('woff2')}`))).join('');

/** A picture drawn afresh at a sensible size, which also leaves behind whatever the original file said about itself. */
const picture=(src:string,most=1300)=>once(most+' '+src,()=>redraw(src,most));
async function redraw(src:string,most:number){
  const got=await fetch(src);
  if(!got.ok)throw new Error('missing');
  const bitmap=await createImageBitmap(await got.blob());
  const scale=Math.min(1,most/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
  canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
  const pen=canvas.getContext('2d')!;
  pen.drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  // JPEG goes into a PDF as it is, which keeps that small too. Only see-through pictures need another kind.
  const dots=pen.getImageData(0,0,canvas.width,canvas.height).data;
  let clear=false;
  for(let i=3;i<dots.length&&!clear;i+=4)clear=dots[i]<250;
  return canvas.toDataURL(clear?'image/webp':'image/jpeg',.84);
}
const pictureOr=(src:string,most?:number)=>src?picture(src,most).catch(()=>''):Promise.resolve('');

/** Everything a note could share. In-world dates are written out in the campaign's own calendar. */
export const partsFor=(page:Page)=>partsOf(page,allFields(page,app.typeById.get(page.type_id)),(f,v)=>{
  const date=f.kind==='gamedate'?parseDate(v):null;
  return date?fmtLong(app.calendar,date):undefined;
});

export interface Built {book:BookData;
  /** Real names that players could read although the guide calls the note something else. */
  given:string[];
  /** Entries whose note has been deleted. */
  gone:string[]}

export async function buildGuide(guide:Guide):Promise<Built>{
  const shownAs=new Map<string,{id:string;title:string}>();
  for(const e of guide.entries){const p=e.page&&app.pageById.get(e.page);if(p)shownAs.set(p.title.toLowerCase(),{id:'p-'+e.id,title:e.title||p.title})}

  async function prose(markdown:string,drop:boolean){
    const holder=new DOMParser().parseFromString(render(withoutEmbeds(withoutPrep(markdown),t=>shownAs.has(t.toLowerCase())),{
      // Anything not in the guide is unknown to it, so nothing about such a note is written down.
      resolve:t=>shownAs.has(t.toLowerCase())?{id:'',type_id:''}:undefined,showSecrets:false,asset:s=>app.asset(s),
    }),'text/html').body;
    for(const a of holder.querySelectorAll('a')){
      const title=a.dataset.title;
      if(title!==undefined){
        const hit=shownAs.get(title.toLowerCase()),said=a.textContent??'';
        const words=hit&&said.trim().toLowerCase()===title.trim().toLowerCase()?hit.title:said;
        if(!hit){a.replaceWith(words);continue}
        const link=document.createElement('a');link.href='#'+hit.id;link.textContent=words;a.replaceWith(link);
      }else if(!/^(https?:|mailto:)/i.test(a.getAttribute('href')??''))a.replaceWith(...a.childNodes);
    }
    await Promise.all([...holder.querySelectorAll('img')].map(async img=>{
      const raw=img.getAttribute('src')??'';
      const data=await pictureOr(/^(data:|https?:|blob:|asset:|\/)/.test(raw)?raw:app.asset(raw));
      if(!data)return img.remove();
      const width=img.getAttribute('width');
      for(const name of img.getAttributeNames())img.removeAttribute(name);
      img.src=data;img.alt='';
      if(width&&/^\d+$/.test(width))img.setAttribute('width',width);
    }));
    for(const d of holder.querySelectorAll('details'))d.open=true;
    for(const box of holder.querySelectorAll('input'))box.replaceWith(box.checked?'☑ ':'☐ ');
    // Headings sit below the entry's own name, however the note numbered them.
    const levels=[...holder.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h=>+h.tagName[1]),top=Math.min(...levels);
    for(const h of holder.querySelectorAll('h1,h2,h3,h4,h5,h6')){
      const n=document.createElement('h'+Math.min(6,+h.tagName[1]-top+3));n.append(...h.childNodes);h.replaceWith(n);
    }
    for(const x of holder.querySelectorAll('*'))for(const name of x.getAttributeNames())
      if(!['href','src','alt','width','open','start','align'].includes(name)&&!(name==='class'&&/^callout/.test(x.className)))x.removeAttribute(name);
    for(const x of holder.querySelectorAll('script,style,iframe,video,audio,object,.callout-icon'))x.remove();
    if(drop&&holder.firstElementChild?.tagName==='P'&&/^[\p{L}]/u.test(holder.firstElementChild.textContent??'')&&(holder.firstElementChild.textContent??'').length>140)holder.firstElementChild.className='first';
    return holder.innerHTML.trim();
  }

  const keys=typeKeys(app.types);
  type Placed={shown:Shown;title:string;subtype:string;date?:string};
  const opening:Shown[]=[],chapters=new Map<string,{key:string;name:string;entries:Placed[]}>(),gone:string[]=[],names:{real:string;shown:string}[]=[];
  const made=await Promise.all(guide.entries.map(async(e:Entry)=>{
    const page=e.page?await app.readNote(e.page).catch(()=>null):null;
    if(e.page&&!page){gone.push(e.id);return}
    const type=page?app.typeById.get(page.type_id):undefined;
    const parts=page?partsFor(page):[],on=(id:string)=>e.parts.includes(id);
    const words=[e.words??'',sharedBody(parts,e.parts)].filter(s=>s.trim()).join('\n\n');
    if(page)names.push({real:page.title,shown:e.title||page.title});
    const shown:Shown={
      id:'p-'+e.id,title:e.title||page?.title||'Untitled',
      kind:on('kind')?page?.subtype??'':'',summary:on('summary')?parts.find(p=>p.id==='summary')?.text??'':'',
      picture:page&&on('picture')?await pictureOr(app.asset(page.banner)):'',
      facts:parts.filter(p=>p.kind==='fact'&&on(p.id)).map(p=>[p.name,p.text]),
      html:await prose(words,guide.look!=='plain'),
    };
    return {shown,type,subtype:page?.subtype??'',date:page?app.pageById.get(page.id)?.date:undefined};
  }));
  for(const m of made){
    if(!m)continue;
    if(!m.type){opening.push(m.shown);continue}
    const own=keys.get(m.type.id)??m.type.id,key=chapterKey(own,m.subtype);
    let chapter=chapters.get(key);
    if(!chapter)chapters.set(key,chapter={key,name:key==='gods'&&own!=='gods'?'Gods':m.type.plural,entries:[]});
    chapter.entries.push({shown:m.shown,title:m.shown.title,subtype:m.subtype,date:m.date});
  }
  const sorted:Chapter[]=[...chapters.values()].sort((a,b)=>chapterAt(a.key)-chapterAt(b.key))
    .map((c,i)=>({id:'c-'+i,name:c.name,entries:c.entries.sort((a,b)=>inOrder(c.key,a,b)).map(e=>e.shown)}));

  const maps=(await Promise.all(guide.maps.map(async(id,i)=>{
    const map=await api.getMap(id);
    if(!map?.image)return;
    const look=mapLook(app.style.cartography,map.data.look),finish=finishes[look.finish];
    const pageOf=(pin:MapPin)=>(pin.pageId?app.pageById.get(pin.pageId):undefined)??(pin.title?app.pageByTitle.get(linkTitle(pin.title).toLowerCase()):undefined);
    try{
      const url=await playerMap(app.asset(map.image),map.data,undefined,{finish,routeInk:look.routeInk||finish.route,tint:look.tint,names:!map.data.hideNames},{
        name:pin=>{const p=pageOf(pin);return p?shownAs.get(p.title.toLowerCase())?.title??p.title:pin.title?linkTitle(pin.title):pin.label??''},
        colour:pin=>pin.color||landmark(pageOf(pin)?.subtype)?.color||app.typeById.get(pageOf(pin)?.type_id??'')?.color||'var(--accent)',
      });
      const data=await redraw(url,2200);
      URL.revokeObjectURL(url);
      return {id:'m-'+i,name:map.name,picture:data};
    }catch{return}
  }))).filter(m=>!!m);

  const book:BookData={title:guide.title||'Wiki',small:guide.small,look:guide.look,cover:guide.cover,opening,chapters:sorted,maps,
    picture:guide.cover?await pictureOr(guide.picture?app.asset(guide.picture):coverOf(app.settings,app.settings.name??'',p=>app.asset(p)),1600):'',
    fonts:await fontsOf(guide.look)};
  const strip=(html:string)=>html.replace(/<img[^>]*>/g,' ').replace(/<[^>]+>/g,' ');
  const said=[book.title,book.small,...maps.map(m=>m.name),...[...opening,...sorted.flatMap(c=>c.entries)].flatMap(e=>[e.title,e.kind,e.summary,...e.facts.flat(),strip(e.html)])].join('\n');
  return {book,given:namesGivenAway(names,said),gone};
}

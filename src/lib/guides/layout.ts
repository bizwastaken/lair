// The finished wiki as one web page: styles, pictures and lettering all inside it, so the
// file opens on its own on any phone or computer. It reads in full without its script,
// which only adds the search box, because some mail and file previews don't run scripts.
import type {Look} from './guide';

export interface Shown {id:string;title:string;kind:string;summary:string;picture:string;facts:[string,string][];html:string}
export interface Chapter {id:string;name:string;entries:Shown[]}
export interface BookData {
  title:string;small:string;look:Look;cover:boolean;picture:string;
  /** Pages written only for the wiki come first, without a chapter of their own. */
  opening:Shown[];chapters:Chapter[];maps:{id:string;name:string;picture:string}[];
  /** @font-face rules with the lettering inside. */
  fonts:string;
}
export const esc=(s:string)=>s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

const LOOK:Record<Look,string>={
  sourcebook:`--desk:#d9cba9;--paper:#f6ecd3;--ink:#2a211a;--soft:#6a5a48;--head:#7a2a1f;--rule:#b98a45;--box:#e9dcb8;--row:#ede0bf;--title:'Cinzel Variable','Book Antiqua',serif;--text:'Newsreader Variable','Book Antiqua',Georgia,serif;--size:17px;--cap:var(--title);--cols:2`,
  chronicle:`--desk:#cbb88f;--paper:#efe0bd;--ink:#2c1f14;--soft:#6d553a;--head:#40241a;--rule:#8a6a3c;--box:#e4d2a6;--row:#e8d7ae;--title:'Grenze Gotisch Variable','IM Fell English',serif;--text:'IM Fell English','Book Antiqua',Georgia,serif;--size:19px;--cap:var(--title);--cols:1`,
  plain:`--desk:#ececec;--paper:#fff;--ink:#1b1b1b;--soft:#5b5b5b;--head:#1b1b1b;--rule:#9a9a9a;--box:#f2f2f2;--row:#f4f4f4;--title:'Newsreader Variable',Georgia,serif;--text:'Newsreader Variable',Georgia,serif;--size:17px;--cap:var(--text);--cols:1`,
};
/** The page behind a print, margins included. Page rules can't read variables. */
const SHEET:Record<Look,string>={sourcebook:'#f6ecd3',chronicle:'#efe0bd',plain:'#fff'};
const css=(look:Look)=>`:root{${LOOK[look]}}
*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--desk);color:var(--ink);font:var(--size)/1.5 var(--text);-webkit-print-color-adjust:exact;print-color-adjust:exact}
a{color:var(--head);text-underline-offset:3px;text-decoration-thickness:1px}
main{max-width:960px;margin:0 auto;padding:28px 16px 60px}
.leaf{background:var(--paper);padding:44px 52px 52px;margin:0 0 22px;box-shadow:0 1px 5px #0003}
.cover{position:relative;padding:0;overflow:hidden;aspect-ratio:3/4;max-height:92vh;margin-inline:auto;background:var(--ink)}
.cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.cover div{position:absolute;inset:auto 0 9%;padding:26px 8%;text-align:center;background:#1d130eea;color:#fff6e4;border-block:2px solid var(--rule)}
.cover h1{margin:0;font:600 clamp(30px,6.4vw,62px)/1.08 var(--title);color:inherit;text-wrap:balance}
.cover p{margin:10px 0 0;font-size:1.1em}
.name{margin:0 0 4px;font:600 clamp(28px,5vw,44px)/1.1 var(--title);color:var(--head);text-wrap:balance}
.contents ol{list-style:none;margin:0;padding:0;columns:2 240px;column-gap:40px}
.contents li{break-inside:avoid;margin:0 0 4px}.contents .part{margin:14px 0 4px;font:600 1.15em/1.2 var(--title)}.contents .part:first-child{margin-top:0}
.contents a{color:inherit;text-decoration:none}.contents a:hover{text-decoration:underline}
input{width:100%;margin:12px 0 18px;padding:10px 12px;font:inherit;color:inherit;background:var(--box);border:1px solid var(--rule);border-radius:3px}
.chapter{margin:0 0 26px;padding:0 0 8px;font:600 clamp(32px,6vw,54px)/1.05 var(--title);color:var(--head);border-bottom:3px double var(--rule)}
article{padding:0 0 30px;scroll-margin-top:16px}article+article{border-top:1px solid var(--rule);padding-top:26px}
article>h2{margin:0;font:600 clamp(25px,4vw,34px)/1.12 var(--title);color:var(--head);text-wrap:balance}
.kind{margin:2px 0 0;font-style:italic;color:var(--soft)}
.sum{margin:10px 0 0;font-size:1.12em;font-style:italic;color:var(--soft)}
.text{columns:var(--cols) 300px;column-gap:34px;margin-top:14px;overflow-wrap:break-word}
.text>*:first-child{margin-top:0}.text p{margin:0 0 .75em;orphans:2;widows:2}
.pic{display:block;width:100%;height:auto;max-height:520px;object-fit:contain;margin:0 0 14px;break-inside:avoid}
.text h3,.text h4,.text h5,.text h6{margin:1.1em 0 .35em;line-height:1.2;break-after:avoid;color:var(--head);font-family:var(--title);font-weight:600}
.text h3{font-size:1.32em;border-bottom:1px solid var(--rule);padding-bottom:3px}.text h4{font-size:1.14em}.text h5,.text h6{font-size:1em}
.text>p.first::first-letter{float:left;font:600 3.5em/.78 var(--cap);padding:.07em .09em 0 0;color:var(--head)}
ul,ol{padding-left:1.3em}.text ul,.text ol{margin:0 0 .8em}
.facts{width:100%;margin:0 0 14px;border-collapse:collapse;font-size:.92em;break-inside:avoid;border-block:2px solid var(--rule)}
.facts th,.facts td{padding:5px 9px;text-align:left;vertical-align:top}.facts th{width:36%;font-weight:600}.facts tr:nth-child(odd){background:var(--row)}
.text table:not(.facts){width:100%;margin:0 0 14px;border-collapse:collapse;font-size:.92em}.text table:not(.facts) :is(td,th){padding:5px 8px;text-align:left;border-bottom:1px solid var(--rule)}
.callout,blockquote{margin:0 0 14px;padding:12px 16px;background:var(--box);border-inline:3px solid var(--rule);break-inside:avoid}
.callout-title{margin:0 0 5px;font:600 1.05em/1.25 var(--title);color:var(--head)}.callout p:last-child,blockquote p:last-child{margin-bottom:0}
.callout-handout{padding:22px 24px;border:1px solid var(--rule);outline:1px solid var(--rule);outline-offset:-6px}
.callout-lore,.callout-abstract{padding:16px 18px;border:0;border-block:3px double var(--rule)}.callout-lore .callout-title,.callout-abstract .callout-title{font-size:1.2em}
.callout-quote,.callout-rumour{padding:4px 0 4px 18px;background:none;border:0;border-left:3px solid var(--rule);font-size:1.08em;font-style:italic}
.callout-quote .callout-title,.callout-rumour .callout-title{font-size:.95em;font-style:normal}
.callout-note,.callout-info,.callout-aside,.callout-example{border:0;border-top:2px solid var(--rule);font-size:.95em}
.text img:not(.pic){max-width:100%;height:auto}
table{break-inside:avoid}hr{border:0;border-top:1px solid var(--rule);margin:18px 0}pre{white-space:pre-wrap;font-size:.85em}
.map{margin:0 0 30px;break-inside:avoid}.map img{display:block;width:100%;height:auto}.map h2{margin:0 0 10px;font:600 26px/1.15 var(--title);color:var(--head)}
[hidden]{display:none!important}
@media(max-width:640px){main{padding:0 0 30px}.leaf{padding:26px 20px 30px;margin:0 0 10px;box-shadow:none}.cover{padding:0;max-height:none}.text>p.first::first-letter{font-size:3em}}
@media print{@page{size:A4;margin:16mm 15mm 18mm;background:${SHEET[look]};@bottom-center{content:counter(page);font:10pt Georgia,serif}}
@page front{margin:0;@bottom-center{content:none}}
html,body{background:none}body{font-size:10.5pt}main{max-width:none;margin:0;padding:0}.leaf{box-shadow:none;margin:0 0 12mm;padding:0;background:none}.chapter,article>h2,.map h2,.kind,.sum{break-after:avoid}
.cover{page:front;width:210mm;height:297mm;margin:0;max-height:none;aspect-ratio:auto;break-after:page}
.text{columns:var(--cols) auto}.pic{max-height:95mm}.map img{max-height:235mm;object-fit:contain}a{color:inherit;text-decoration:none}.find{display:none}}`;

const script=`(function(){var f=document.querySelector('.find');if(!f)return;f.hidden=false;
var all=[].slice.call(document.querySelectorAll('article')),rows=[].slice.call(document.querySelectorAll('.contents li[data-for]'));
f.addEventListener('input',function(){var q=f.value.trim().toLowerCase();rows.forEach(function(r){var a=document.getElementById(r.getAttribute('data-for'));
r.hidden=!!q&&!(a&&a.textContent.toLowerCase().indexOf(q)>=0)})})})();`;

function entry(e:Shown){
  const facts=e.facts.length?'<table class="facts">'+e.facts.map(([k,v])=>`<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')+'</table>':'';
  const picture=e.picture?`<img class="pic" src="${e.picture}" alt="">`:'';
  const inside=picture+facts+e.html;
  return `<article id="${e.id}"><h2>${esc(e.title)}</h2>${e.kind?`<p class="kind">${esc(e.kind)}</p>`:''}${e.summary?`<p class="sum">${esc(e.summary)}</p>`:''}${inside?`<div class="text">${inside}</div>`:''}</article>`;
}
/** The inside of the page, on its own so the preview can swap it without losing its place. */
export function bookBody(b:BookData){
  const row=(id:string,name:string)=>`<li data-for="${id}"><a href="#${id}">${esc(name)}</a></li>`;
  const count=b.opening.length+b.maps.length+b.chapters.reduce((n,c)=>n+c.entries.length,0);
  const cover=b.cover?`<section class="leaf cover">${b.picture?`<img src="${b.picture}" alt="">`:''}<div><h1>${esc(b.title)}</h1>${b.small?`<p>${esc(b.small)}</p>`:''}</div></section>`:'';
  // One or two pages are an extract, which needs no list of what is in it.
  const contents=count>2?`<nav class="leaf contents" aria-label="Contents"><h2 class="name">${b.cover?'Contents':esc(b.title)}</h2><input class="find" type="search" placeholder="Search" aria-label="Search" hidden><ol>${
    b.opening.map(e=>row(e.id,e.title)).join('')}${b.chapters.map(c=>`<li class="part"><a href="#${c.id}">${esc(c.name)}</a></li>`+c.entries.map(e=>row(e.id,e.title)).join('')).join('')}${
    b.maps.length?'<li class="part"><a href="#maps">Maps</a></li>'+b.maps.map(m=>`<li><a href="#${m.id}">${esc(m.name)}</a></li>`).join(''):''}</ol></nav>`:'';
  return '<main>'+cover+contents
    +(b.opening.length?`<section class="leaf">${b.opening.map(entry).join('')}</section>`:'')
    +b.chapters.map(c=>`<section class="leaf" id="${c.id}">${count>2?`<h1 class="chapter">${esc(c.name)}</h1>`:''}${c.entries.map(entry).join('')}</section>`).join('')
    +(b.maps.length?`<section class="leaf" id="maps">${count>2?'<h1 class="chapter">Maps</h1>':''}${b.maps.map(m=>`<figure class="map" id="${m.id}"><h2>${esc(m.name)}</h2><img src="${m.picture}" alt="${esc(m.name)}"></figure>`).join('')}</section>`:'')
    +'</main>';
}
export const bookStyle=(b:BookData)=>b.fonts+css(b.look);
export const bookPage=(b:BookData)=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(b.title)}</title><style>${bookStyle(b)}</style></head><body>${bookBody(b)}<script>${script}</script></body></html>`;

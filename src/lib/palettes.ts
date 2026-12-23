import type {VaultStyle} from './styleSettings';
// Colour palettes, the same ones as the "Campaign look" snippet in the owner's Obsidian vault
// (Style Settings > Campaign look > Palette), so Lair looks like the vault they already use.

export interface Palette {
  name: string;
  app: string; // outer bar / rail
  side: string; // sidebar
  note: string; // page surface
  raised: string; // panels, cards
  input: string; // inputs, chips
  embed: string;
  hr: string;
  text: string;
  soft: string;
  faint: string;
  accent: string;
  accentLite: string;
  accentDark: string;
  link: string;
  tag: string;
  tagText: string;
  code: string;
  h: [string, string, string, string, string, string];
  onAccent: string;
  /** Underline h2/h3 (the vault's Campaign look does; Quiet doesn't). */
  rule?: boolean;
}

const P0 = (
  name: string,
  [app, side, note, raised, input, embed, hr]: string[],
  [text, soft, faint]: string[],
  [accent, accentLite, accentDark, link, tag, tagText, code, onAccent]: string[],
  h: string[],
): Palette => ({ name, app, side, note, raised, input, embed, hr, text, soft, faint, accent, accentLite, accentDark, link, tag, tagText, code, onAccent, h: h as Palette['h'], rule: true });
const P = P0;

export const PALETTES: Record<string, Palette> = {
  quiet: { ...P('Quiet', ['#111111', '#111111', '#161616', '#1c1c1c', '#232323', '#1a1a1a', '#262626'], ['#e6e3dc', '#b5b2aa', '#6f6d68'], ['#e8b86b', '#f3cf92', '#5e4520', '#e8b86b', '#2a2418', '#e8b86b', '#d6b98a', '#1c1407'], ['#f1eee8', '#ece9e2', '#e2ded6', '#cfcbc3', '#b5b2aa', '#9a978f']), rule: false },
  evergreen: P('Evergreen', ['#111514', '#151a18', '#191e1d', '#202624', '#282f2c', '#141916', '#363f3a'], ['#f2ecdc', '#b9c2b9', '#819087'], ['#debc79', '#eed39b', '#6a4e24', '#ebcc8c', '#30342b', '#e8ca93', '#c6b58a', '#1e211a'], ['#f2ecdc', '#e6d0a7', '#debc79', '#c6c9b6', '#95b7a2', '#adb7ae']),
  dungeon: P('Dungeon', ['#0f1113', '#121518', '#171a1e', '#1c2024', '#252a30', '#14171a', '#2b3036'], ['#d8d3c7', '#a3a097', '#5f6266'], ['#e05a46', '#f2836b', '#642019', '#f2836b', '#301412', '#f2836b', '#c9b27a', '#1f0704'], ['#f2836b', '#e66f72', '#d6a86c', '#d68fa6', '#8fb3a0', '#a3a097']),
  tavern: P('Tavern', ['#120e0b', '#16110d', '#1c1612', '#231b16', '#2c231c', '#1a1410', '#3a2e23'], ['#e6d9c0', '#b9a88b', '#75664f'], ['#c9a052', '#e6c27a', '#5a4422', '#e6c27a', '#2d2316', '#e6c27a', '#d9826a', '#1c140a'], ['#e6c27a', '#d9826a', '#9cb380', '#c39bd3', '#8fb8c9', '#b9a88b']),
  rose: P('Rose Garden', ['#150e11', '#191114', '#211719', '#2a2022', '#34292b', '#1c1316', '#403537'], ['#f0dfdf', '#c4a4a8', '#85686d'], ['#d98a9c', '#f2b3c0', '#6b3543', '#f2b3c0', '#39262a', '#f2b3c0', '#e5a98a', '#260d14'], ['#f2b3c0', '#e8bd8f', '#a9bd8a', '#cfa3d6', '#95b9c4', '#c4a4a8']),
  blossom: P('Cherry Blossom', ['#171016', '#1c131b', '#241923', '#2d222c', '#372b35', '#1f151e', '#433741'], ['#f5e3ee', '#cba8be', '#8b6a80'], ['#f08cb8', '#ffb8d4', '#7a2f57', '#ffb8d4', '#3f2836', '#ffb8d4', '#f5b0a0', '#330a20'], ['#ffb8d4', '#f5c9a8', '#9fd0b4', '#c5a8f0', '#9cc6ea', '#cba8be']),
  lavender: P('Lavender', ['#12101a', '#16141f', '#1d1a29', '#262332', '#2f2c3b', '#191623', '#3b3847'], ['#e6e0f2', '#b0a5c9', '#736a8e'], ['#a98be0', '#cdb6f5', '#4a3878', '#cdb6f5', '#2f2941', '#cdb6f5', '#e3a0c6', '#170c30'], ['#cdb6f5', '#e3a0c6', '#9ccfc0', '#f0c79a', '#98b8ea', '#b0a5c9']),
  mermaid: P('Mermaid', ['#0c1418', '#0f191d', '#142127', '#1d2a30', '#263339', '#111c21', '#324045'], ['#dcedec', '#97b8ba', '#5d7d82'], ['#56c2b8', '#92e3d8', '#1f5a58', '#92e3d8', '#1d363a', '#92e3d8', '#eaa0c8', '#04211f'], ['#92e3d8', '#eaa0c8', '#f2d39b', '#b8a8f0', '#8cc4ee', '#97b8ba']),
  meadow: P('Island Meadow', ['#0f140e', '#131911', '#1a2117', '#232a1f', '#2d3328', '#161c13', '#393f33'], ['#e9e8d3', '#acb295', '#6f765b'], ['#e0b94f', '#f3d685', '#5c4a1a', '#f3d685', '#34351e', '#f3d685', '#e69a74', '#241a03'], ['#f3d685', '#9ccb7a', '#86c3c9', '#f0a78f', '#b9a9dd', '#acb295']),
  seaside: P('Seaside Village', ['#0d1319', '#10181f', '#172029', '#202932', '#2a323a', '#131b23', '#363e46'], ['#e6eaea', '#a3b5bf', '#667a87'], ['#f0886c', '#ffb39a', '#70352a', '#ffb39a', '#332e32', '#ffb39a', '#f0cd84', '#2e0d05'], ['#ffb39a', '#7fcac6', '#f0cd84', '#94c4f0', '#d3a8d8', '#a3b5bf']),
  lantern: P('Lantern Night', ['#0f0f1c', '#121221', '#19192b', '#222233', '#2c2b3b', '#151525', '#383846'], ['#ebe5dc', '#ada7bd', '#6f6b87'], ['#f2a541', '#ffcb7d', '#694316', '#ffcb7d', '#352b2e', '#ffcb7d', '#ee92b8', '#2a1703'], ['#ffcb7d', '#ee92b8', '#8fd0b8', '#b3a6f2', '#86bdf0', '#ada7bd']),
  moonlight: P('Moonlight', ['#0c1018', '#0f141d', '#151b27', '#1e2430', '#272d39', '#111721', '#333945'], ['#e0e6f0', '#9eabc0', '#64708a'], ['#8fb0e8', '#bdd3fa', '#2f4878', '#bdd3fa', '#252e40', '#bdd3fa', '#a8d4dc', '#081530'], ['#bdd3fa', '#b9a6e8', '#a8d4dc', '#e8b6cc', '#e6d3a3', '#9eabc0']),
};

export const DEFAULT_PALETTE = 'quiet';

/** Point the CSS variables at a palette. */
// Light mode (design C): warm paper surfaces and dark ink. The palette keeps its accent.
const LIGHT = {
  app: '#e9e2d3', side: '#efe9dc', note: '#f6f2e9', raised: '#fbf8f1', input: '#e6dece', embed: '#eee6d6', hr: '#d9cdb6',
  text: '#2a241c', soft: '#5a5040', faint: '#a39882', link: '#8a3a1e', code: '#6b4a1c',
  h: ['#1d1915', '#1d1915', '#3a3128', '#4a4034', '#5a5040', '#7a6e58'],
};

const PARCHMENT = P('Manuscript', ['#d8c39f','#e4ceaa','#ecdbb8','#f8ebcf','#fdf1d8','#f1dfbd','#cdb38a'],
  ['#322119','#5f402d','#796043'], ['#87322a','#a54030','#672119','#80321e','#e6cca1','#713425','#724325','#fff2d6'],
  ['#41231c','#692d22','#823324','#64412d','#71532f','#664636']);

function channels(hex:string){
  return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
}
function mix(a:string,b:string,amount:number){
  const end=channels(b);
  return '#'+channels(a).map((v,i)=>Math.round(v+(end[i]-v)*amount).toString(16).padStart(2,'0')).join('');
}
function luminance(hex:string){
  const [r,g,b]=channels(hex).map(n=>n<=10?n/3294.6:((n/255+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
}
export function contrast(a:string,b:string){
  const x=luminance(a)+.05,y=luminance(b)+.05;
  return Math.max(x/y,y/x);
}
function legible(colour:string,background:string){
  const direction=luminance(background)>.18?'#000000':'#ffffff';
  for(let i=0;i<=40;i++){
    const value=mix(colour,direction,i/40);
    if(contrast(value,background)>=4.5)return value;
  }
  return direction;
}

export const inks={
  manuscript:{name:'Manuscript',accent:PARCHMENT.accent},
  forest:{name:'Forest',accent:'#365438'},
  indigo:{name:'Indigo',accent:'#394579'},
  sepia:{name:'Sepia',accent:'#63432c'}
};

export function colours(style:VaultStyle){
  const base=PALETTES[style.palette]??PALETTES[DEFAULT_PALETTE];
  const light=style.theme!=='dark';
  const p=style.theme==='parchment'?PARCHMENT:light
    ? {...base,...LIGHT,accent:base.accentDark,tag:LIGHT.input,tagText:LIGHT.soft,link:base.accentDark}
    : base;
  const surface=light?p.note:p.input;
  const paperInk=style.theme==='parchment'&&style.ink!=='manuscript'?inks[style.ink].accent:'';
  const accent=legible(style.accent||paperInk||p.accent,surface);
  const onAccent=contrast(p.onAccent,accent)>=4.5?p.onAccent:luminance(accent)>.18?'#000000':'#ffffff';
  const hover=mix(accent,light?'#000000':'#ffffff',.11);
  const h=p.h.map(c=>style.mono?accent:legible(paperInk?mix(c,paperInk,.7):c,p.note));
  return {...p,h,accent,onAccent,accentLite:contrast(hover,onAccent)>=4.5?hover:accent,
    link:style.accent||paperInk?accent:legible(p.link,surface),faint:legible(p.faint,surface)};
}

/** Trim, leather and lettering over pictures. The brown and gold set belongs to the Manuscript ink;
 *  every other look gets the same three roles from its own accent. */
export function trim(style:VaultStyle){
  const p=colours(style);
  if(style.theme==='parchment'&&style.ink==='manuscript'&&!style.accent)return {binding:'#36231e',brass:'#e8b46e',art:'#ffda97'};
  const binding=style.theme==='dark'?p.app:legibleUnder(mix(p.accent,'#17120f',.62),ON_ART);
  return {binding,brass:style.theme==='dark'?p.accent:legible(mix(p.accent,ON_ART,.5),binding),art:mix(p.accent,ON_ART,.72)};
}
const ON_ART='#fff6e4';
/** Darken a background until light text reads clearly on it. */
function legibleUnder(background:string,text:string){
  for(let i=0;i<=20;i++){
    const value=mix(background,'#000000',i/20);
    if(contrast(value,text)>=7)return value;
  }
  return '#000000';
}

export function applyPalette(style:VaultStyle) {
  const root=document.documentElement;
  const {corners}=style;
  const light=style.theme!=='dark',parchment=style.theme==='parchment';
  root.classList.toggle('manuscript',parchment);
  root.classList.toggle('line-highlight',style.activeLine);
  root.classList.toggle('calm',style.calm);
  root.classList.toggle('striped',style.stripes);
  root.classList.toggle('box-left',style.boxLeft);
  root.classList.toggle('hide-hints',!style.hints);
  root.classList.toggle('large-checks',style.largeChecks);
  root.classList.toggle('readable-done',style.readableDone);
  root.dataset.headings=style.headings;
  root.dataset.tabs=style.tabs;
  root.classList.toggle('theme-cards',style.cards==='theme');
  const p=colours(style);
  const r=root.style;
  const set = (k: string, v: string) => r.setProperty(k, v);
  set('--font-display',style.sans?'var(--font-ui)':'var(--font-book)');
  set('--note-font',style.body==='serif'?'var(--font-book)':'var(--font-ui)');
  set('--note-size',style.size+'px');
  set('--note-leading',String(style.spacing));
  set('--text-width',style.width+'px');
  set('--box-width',style.boxWidth+'px');
  set('--scroll-width',style.scroll+'px');
  set('--stripe',style.stripes?'color-mix(in srgb,var(--ink) 4%,var(--bg-raised))':'var(--bg-raised)');
  set('--nav-bg',parchment?'var(--binding)':p.side);
  set('--nav-ink',parchment?'var(--on-art)':p.text);
  const {binding,brass,art}=trim(style);
  set('--binding',binding);
  set('--brass',brass);
  set('--art-accent',art);
  set('--nav-accent',parchment?(style.accent||style.ink!=='manuscript'?legible(mix(p.accent,ON_ART,.65),binding):'var(--brass)'):p.accent);
  set('--danger',light?'#90271b':'#f18e7f');
  set('--bg-app', p.app);
  set('--bg-side', p.side);
  set('--bg-note', p.note);
  set('--bg-raised', p.raised);
  set('--bg-input', p.input);
  set('--bg-embed', p.embed);
  set('--hr', p.hr);
  set('--ink', p.text);
  set('--ink-2', p.soft);
  set('--ink-3', `color-mix(in srgb, ${p.soft} 55%, ${p.faint})`);
  set('--ink-4', p.faint);
  set('--accent', p.accent);
  set('--accent-lite', p.accentLite);
  set('--accent-dark', p.accentDark);
  set('--accent-ink', p.onAccent);
  set('--link', p.link);
  set('--tag', p.tag);
  set('--tag-text', p.tagText);
  set('--code', p.code);
  p.h.forEach((c, i) => set(`--h${i + 1}`, c));
  set('--h-rule', style.headings==='underline'?'1':'0');
  const rad = corners === 'round' ? ['10px', '7px'] : corners === 'square' ? ['0px', '0px'] : ['6px', '4px'];
  set('--radius', rad[0]);
  set('--radius-sm', rad[1]);
  set('--secret-ink', light ? '#7a4a9e' : '#d3b5ec');
  set('--shadow', light ? '0 12px 30px -14px rgba(60, 40, 10, 0.35)' : '0 12px 30px -12px rgba(0, 0, 0, 0.7)');
  r.colorScheme = light ? 'light' : 'dark';
  document.documentElement.classList.toggle('light', light);
}

/** Obsidian Style Settings palette class (cl-pal-dungeon) to a Lair palette id. */
export function fromStyleSettings(value: string | undefined): string | undefined {
  const id = value?.replace(/^cl-pal-/, '');
  return id && Object.hasOwn(PALETTES,id) ? id : undefined;
}

import {PALETTES, fromStyleSettings} from './palettes.ts';
import {chosen,mapLook,type MapLook} from './maps/cartography.ts';
import type {Settings} from './types';

export interface VaultStyle {
  cartography:MapLook;
  theme:'parchment'|'light'|'dark';
  palette:string;
  ink:'manuscript'|'forest'|'indigo'|'sepia';
  cards:'paper'|'theme';
  accent:string;
  corners:'square'|'soft'|'round';
  headings:'underline'|'band'|'plain';
  mono:boolean;
  sans:boolean;
  body:'sans'|'serif';
  size:number;
  spacing:number;
  width:number;
  boxWidth:number;
  boxLeft:boolean;
  hints:boolean;
  largeChecks:boolean;
  readableDone:boolean;
  stripes:boolean;
  activeLine:boolean;
  calm:boolean;
  scroll:number;
  tabs:'top'|'bottom';
  artwork:'theme'|'always'|'never';
}

export const defaults:VaultStyle={
  cartography:mapLook(),
  theme:'parchment',palette:'quiet',ink:'manuscript',cards:'paper',accent:'',corners:'soft',
  headings:'underline',mono:false,sans:false,body:'sans',size:16,spacing:1.65,
  width:700,boxWidth:300,boxLeft:false,hints:true,largeChecks:false,
  readableDone:false,stripes:true,activeLine:false,calm:false,scroll:10,tabs:'top',artwork:'theme'
};

export const vaultPreset:VaultStyle={
  ...defaults,theme:'dark',palette:'dungeon',width:860,corners:'square',scroll:8,tabs:'bottom',activeLine:true
};

export const limits={
  size:[13,23,1],spacing:[1.25,2,0.05],width:[520,1060,10],boxWidth:[220,460,10],scroll:[6,16,1]
} as const;

function validStyle(values:Record<string,unknown>, fallback:VaultStyle):VaultStyle {
  const output={...fallback,cartography:mapLook(fallback.cartography,chosen(values.cartography as Partial<MapLook>))};
  for(const k of Object.keys(defaults) as (keyof VaultStyle)[]){
    if(typeof defaults[k]==='boolean' && typeof values[k]==='boolean')Object.assign(output,{[k]:values[k]});
  }
  for(const [key,[min,max,step]] of Object.entries(limits)){
    const n=values[key];
    if(typeof n==='number'&&Number.isFinite(n)){
      const adjusted=Math.max(min,Math.min(max,Math.round(n/step)*step));
      Object.assign(output,{[key]:Number(adjusted.toFixed(2))});
    }
  }
  const choices={ink:['manuscript','forest','indigo','sepia'],cards:['paper','theme'],theme:['parchment','light','dark'],corners:['square','soft','round'],
    headings:['underline','band','plain'],body:['sans','serif'],tabs:['top','bottom'],artwork:['theme','always','never']};
  for(const [key,choicesForKey] of Object.entries(choices)){
    const value=values[key];
    if(typeof value==='string'&&choicesForKey.includes(value))Object.assign(output,{[key]:value});
  }
  if(typeof values.palette==='string'&&Object.hasOwn(PALETTES,values.palette))output.palette=values.palette;
  if(typeof values.accent==='string'&&/^(?:#[0-9a-f]{6})?$/i.test(values.accent))output.accent=values.accent;
  return output;
}

// Legacy campaigns keep their existing appearance until the first explicit style change.
export function campaignStyle(settings:Settings):VaultStyle {
  const {pageStyle, palette, corners}=settings;
  const paper=pageStyle==='wayfarer'||((!pageStyle||pageStyle==='night')&&(!palette||palette==='quiet'));
  const theme=paper?'parchment':pageStyle==='codex'||pageStyle==='parchment'?'light':'dark';
  const initial=validStyle({theme,palette,corners},defaults);
  return validStyle({...settings.styleV1},initial);
}

export function importStyle(data:unknown,current:VaultStyle):VaultStyle {
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Choose a Style Settings JSON file.');
  const obj=data as Record<string,unknown>;
  if(obj.gamemasterStyle===1&&obj.style&&typeof obj.style==='object'&&!Array.isArray(obj.style)){
    return validStyle(obj.style as Record<string,unknown>,current);
  }
  const values:Record<string,unknown>={};
  const keys:Record<string,string>={
    'campaign-look@@cl-plain-headings':'sans','campaign-look@@cl-mono-headings':'mono',
    'campaign-look@@cl-infobox-width':'boxWidth','campaign-look@@cl-infobox-left':'boxLeft',
    'campaign-look@@cl-calm':'calm','campaign-look@@cl-big-checks':'largeChecks',
    'campaign-look@@cl-done-plain':'readableDone','campaign-look@@cl-table-stripes':'stripes',
    'ITS@@file-line-width':'width','ITS@@scrollbar-width':'scroll'
  };
  for(const [key,field] of Object.entries(keys))if(Object.hasOwn(obj,key))values[field]=obj[key];
  const get=(key:string)=>obj['campaign-look@@cl-'+key];
  if(typeof get('hide-hints')==='boolean')values.hints=!get('hide-hints');
  if(typeof get('no-line')==='boolean')values.activeLine=!get('no-line');
  if(typeof get('banded-headings')==='boolean')values.headings=get('banded-headings')?'band':'underline';
  const radius=obj['ITS@@radius-s'];
  if(typeof radius==='number')values.corners=radius<=0?'square':radius<7?'soft':'round';
  if(obj['ITS@@ITS-Sidebar-Styling']==='sidebar-tabs-underline')values.tabs='bottom';
  const raw=get('palette');
  const palette=typeof raw==='string'?fromStyleSettings(raw):undefined;
  if(palette)Object.assign(values,{theme:'dark',palette,accent:''});
  if(!Object.keys(values).length)throw Error('No supported Campaign look or ITS settings found.');
  return validStyle(values,current);
}

// The rules a community module's module.json must meet. See docs/MODULES.md.
export const MODULE_API=1;
export const MAX_CODE=1_000_000;
export const PERMISSIONS={
  'notes:read':'Read every note in this campaign, including DM secrets',
  'notes:add':'Create notes, and add text to the end of existing ones',
  'initiative:read':'See the current fight in Initiative'
} as const;
export type Permission=keyof typeof PERMISSIONS;
export interface ModuleOption {
  key:string;label:string;description?:string;type:'toggle'|'text'|'number'|'select';options?:string[];default:string|number|boolean;
}
export interface Manifest {
  id:string;name:string;version:string;api:number;description:string;author:string;icon:string;
  permissions:Permission[];settings:ModuleOption[];
  /** Where its panel opens: a tool beside the page, or a page of its own. */ opens:'beside'|'page';
}

const text=(v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';
export const MODULE_ID=/^[a-z0-9][a-z0-9-]{1,39}$/;

export function validOption(o:ModuleOption,value:unknown):string|number|boolean{
  if(o.type==='toggle')return typeof value==='boolean'?value:o.default;
  if(o.type==='number')return typeof value==='number'&&Number.isFinite(value)?value:o.default;
  if(o.type==='select')return typeof value==='string'&&o.options!.includes(value)?value:o.default;
  return typeof value==='string'?value.slice(0,2000):o.default;
}

/** Check a module.json. Throws a message the DM can read. */
export function readManifest(raw:string):Manifest{
  let data:Record<string,unknown>;
  try{data=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw Error('module.json is not valid JSON.')}
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('module.json must hold one object.');
  const id=text(data.id,60),name=text(data.name,40);
  if(!MODULE_ID.test(id))throw Error('module.json needs an id using lowercase letters, numbers and dashes.');
  if(!name)throw Error('module.json needs a name.');
  if(typeof data.api!=='number'||!Number.isInteger(data.api)||data.api<1)throw Error('module.json needs "api": 1.');
  if(data.api>MODULE_API)throw Error('This module needs a newer version of Gamemaster.');
  const permissions=Array.isArray(data.permissions)?data.permissions:[];
  const unknown=permissions.find(p=>typeof p!=='string'||!Object.hasOwn(PERMISSIONS,p));
  if(unknown!==undefined)throw Error(`Unknown permission: ${String(unknown).slice(0,40)}.`);
  if(data.opens!==undefined&&data.opens!=='beside'&&data.opens!=='page')throw Error('In module.json, "opens" is "beside" or "page".');
  const settings:ModuleOption[]=[];
  for(const s of (Array.isArray(data.settings)?data.settings:[]).slice(0,40) as Record<string,unknown>[]){
    const key=text(s?.key,40),label=text(s?.label,80);
    const type=s?.type as ModuleOption['type'];
    if(!/^\w+$/.test(key)||key==='__proto__'||!label||!['toggle','text','number','select'].includes(type)||settings.some(o=>o.key===key))
      throw Error('A setting in module.json needs its own key, a label and a type.');
    const options=type==='select'?(Array.isArray(s.options)?s.options:[]).filter((v):v is string=>typeof v==='string').slice(0,50):undefined;
    if(options&&!options.length)throw Error(`The setting "${label}" needs options to choose from.`);
    const option:ModuleOption={key,label,type,options,description:text(s.description,200)||undefined,
      default:type==='toggle'?false:type==='number'?0:options?.[0]??''};
    option.default=validOption(option,s.default);
    settings.push(option);
  }
  return {id,name,api:data.api,version:text(data.version,20)||'0.0.0',description:text(data.description,300),
    author:text(data.author,60),icon:text(data.icon,40)||'sparkles',permissions:[...new Set(permissions)] as Permission[],settings,opens:data.opens==='page'?'page':'beside'};
}

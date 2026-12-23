// Builds public/starter/srd.json.gz: the free rules a new DM sees before they add a library.
// Source: the npm package @opencharacter/5e-srd-5.2 (SRD 5.2.1, CC-BY-4.0), unpacked anywhere.
//   npm pack @opencharacter/5e-srd-5.2 && tar xzf *.tgz
//   node scripts/build-starter.mjs path/to/package
// That package has no text for conditions, so the SRD's own words are in starter-conditions.json.
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';

const from=process.argv[2];
if(!from){console.error('Give the path of the unpacked package.');process.exit(1)}
const here=import.meta.dirname;
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const content=read(path.join(from,'dist/release.json')).content;
const text=read(path.join(from,'dist/i18n/en.json'));
const conditions=read(path.join(here,'starter-conditions.json'));
const byId=new Map(content.map(c=>[c.id,c]));

const SOURCE='SRD 5.2.1';
const book={source:SOURCE,edition:'2024'};
const tail=id=>id.split('.').at(-1);
const cap=s=>s[0].toUpperCase()+s.slice(1);
const plain=s=>s.replace(/-/g,' ');
const title=s=>plain(s).split(' ').map(w=>/^(of|the|and)$/.test(w)?w:cap(w)).join(' ');
const nameOf=id=>text[id+'.name']??title(tail(id));
const say=id=>text[id+'.description']??'';
const compact=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!=null&&v!==false&&v!==''&&!(Array.isArray(v)&&!v.length)));
const feet=n=>n===5280?'1 mile':n>5280&&n%5280===0?n/5280+' miles':n+' feet';

// Attack bonuses and dice become the marks the stat block turns into buttons.
const marked=s=>s
  .replace(/(Attack Roll:\*) ([+-]\d+)/g,'$1 `atk:$2`')
  .replace(/\((\d+d\d+(?: [+-] \d+)?)\)/g,'(`damage:$1`)');

const ABILITIES=['str','dex','con','int','wis','cha'];
const SKILLS={athletics:'str',acrobatics:'dex',stealth:'dex','sleight-of-hand':'dex',arcana:'int',history:'int',investigation:'int',nature:'int',religion:'int','animal-handling':'wis',insight:'wis',medicine:'wis',perception:'wis',survival:'wis',deception:'cha',intimidation:'cha',performance:'cha',persuasion:'cha'};
const RATING={0.125:'1/8',0.25:'1/4',0.5:'1/2'};
const SECTION={trait:'traits',action:'actions','bonus-action':'bonus_actions',reaction:'reactions',legendary:'legendary_actions'};

function languages(f){
  const known=(f.languages??[]).map(nameOf);
  if(f.allLanguages)known.unshift('All');
  if(f.otherLanguages)known.push('plus '+f.otherLanguages+' other language'+(f.otherLanguages>1?'s':''));
  if(f.understands||f.otherLanguagesUnderstood||f.understandsCommands){
    const heard=(f.understands??[]).map(nameOf);
    if(f.otherLanguagesUnderstood)heard.push('the languages it knew in life');
    if(f.understandsCommands)heard.push('commands');
    known.push('understands '+heard.join(', ')+' but can’t speak');
  }
  if(f.telepathy)known.push('telepathy '+f.telepathy+' ft.');
  return known;
}
function monster(c){
  const f=c.fields,pb=Math.max(2,2+Math.floor((Math.ceil(f.cr)-1)/4));
  const mod=a=>Math.floor((f[a]-10)/2);
  const skills=Object.fromEntries((f.skills??[]).map(s=>{
    const k=tail(s);
    return [plain(k),mod(SKILLS[k])+pb*(f.expertise?.includes(s)?2:1)];
  }));
  const speed=compact({walk:f.speed,burrow:f.burrowSpeed,climb:f.climbSpeed,fly:f.hover?{number:f.flySpeed,condition:'(hover)'}:f.flySpeed,swim:f.swimSpeed});
  const parts={traits:[],actions:[],bonus_actions:[],reactions:[],legendary_actions:[]};
  for(const id of f.entries){
    const e=byId.get(id),d=e.fields??{};
    const limit=d.recharge?{type:'recharge_on_roll',param:d.recharge}:d.perDay?{type:'per_day',param:d.perDay}:undefined;
    const lair=d.perDayLair?'*In its lair: '+d.perDayLair+'/Day.* ':'';
    parts[SECTION[d.kind]].push(compact({name:nameOf(id),recharge:limit,entries:[lair+marked(say(id))]}));
  }
  if(parts.legendary_actions.length)parts.legendary_actions.unshift({name:'Uses',entries:[
    f.legendaryActions+(f.legendaryActionsLair?' ('+f.legendaryActionsLair+' in its lair)':'')+'. Immediately after another creature’s turn, it can expend a use to take one of these actions. It regains all expended uses at the start of each of its turns.']});
  const damage=k=>(f[k]??[]).map(nameOf).map(x=>x.toLowerCase());
  return compact({...book,
    size:[...(f.sizeAlt?[cap(f.sizeAlt)]:[]),cap(f.size)].sort((a,b)=>Number(b==='Medium')-Number(a==='Medium')),
    type:f.swarmOf?{type:'swarm of '+f.swarmOf+' '+(f.creatureType==='undead'?'undead':f.creatureType+'s')}:f.typeTag?{type:f.creatureType,tags:[plain(f.typeTag)]}:f.creatureType,
    alignment:plain(f.alignment),
    ac:f.ac,hp:{average:f.hp,formula:f.hitDice},initiative:f.initiative,speed,
    abilities:Object.fromEntries(ABILITIES.map(a=>[a,f[a]])),
    saves:f.saves&&Object.fromEntries(f.saves.map(s=>[tail(s),mod(tail(s))+pb])),
    skills:Object.keys(skills).length?skills:undefined,
    damage_vulnerabilities:damage('damageVulnerabilities'),damage_resistances:damage('damageResistances'),damage_immunities:damage('damageImmunities'),
    condition_immunities:[...(f.conditionImmunities??[]).map(x=>tail(x)),...(f.exhaustionImmune?['exhaustion']:[])].sort(),
    senses:[['blindsight',f.blindsight],['darkvision',f.darkvision],['tremorsense',f.tremorsense],['truesight',f.truesight]].filter(([,n])=>n).map(([k,n])=>k+' '+n+' ft.'+(k==='darkvision'&&f.darkvisionMagical?' (unimpeded by magical Darkness)':'')),
    languages:languages(f),cr:RATING[f.cr]??String(f.cr),xp:f.xp,...parts});
}
function spell(c){
  const f=c.fields;
  const range=f.rangeKind==='ranged'?feet(f.range):f.rangeKind==='self'&&f.areaSize?'Self ('+f.areaSize+'-foot '+f.areaShape+')':f.rangeKind;
  const trigger=text[c.id+'.texts.trigger'],stuff=text[c.id+'.texts.material'];
  const time=f.castingTime==='action'?'1 action':f.castingTime==='bonus-action'?'1 bonus action':plain(f.castingTime);
  const n=f.durationAmount;
  const duration=f.durationUnit==='instantaneous'||f.durationUnit==='special'?f.durationUnit:f.durationUnit==='until-dispelled'?'until dispelled':(f.concentration?'up to ':'')+n+' '+f.durationUnit+(n>1?'s':'');
  return compact({...book,level:f.level,school:f.school,classes:f.classes.map(nameOf),
    casting_time:time+(trigger?', '+trigger:''),range,ritual:f.ritual,concentration:f.concentration,
    components:compact({v:f.verbal,s:f.somatic,m:f.material&&(stuff??true)}),duration,description:say(c.id)});
}
const attunement=f=>f.requiresAttunement&&(f.attunementClasses?'by a '+f.attunementClasses.map(x=>nameOf(x).toLowerCase()).join(', ').replace(/, ([^,]+)$/,' or $1'):true);
// How charges come back is in the description, in full.
const charges=f=>f.maxCharges&&{max:f.maxCharges};
function weapon(c){
  const f=c.fields;
  const known=['finesse','heavy','light','loading','reach','thrown','two-handed','versatile','ammunition'];
  return compact({...book,type:'weapon',category:f.category+' '+f.range,rarity:'none',weight:f.weight,cost:f.cost,
    damage:{dice:f.damage,type:f.damageType,versatile_dice:f.versatileDamage},range:f.normalRange&&{normal:f.normalRange,long:f.longRange},
    properties:(c.tags??[]).map(t=>t.replace(/^property\./,'')).filter(t=>known.includes(t)).map(plain),mastery:[f.mastery],description:say(c.id)});
}
function armor(c){
  const f=c.fields,shield=f.category==='shield';
  return compact({...book,type:shield?'shield':'armor',category:shield?'':f.category,rarity:'none',weight:f.weight,cost:f.cost,
    ac:{base:shield?'+'+f.baseAc:f.baseAc,add_dex:f.addDex,dex_max:f.maxDex},strength_required:f.strength,stealth_disadvantage:f.stealthDisadvantage,description:say(c.id)});
}
const goods=c=>{
  const f=c.fields;
  return compact({...book,type:c.type==='tool'?'tool':c.type==='mount'?'mount':c.type==='vehicle'?'vehicle':plain(f.category??'adventuring gear'),rarity:'none',weight:f.weight,cost:f.cost,
    description:[f.bundle?'Sold in bundles of '+f.bundle+'. The price is for one.':'',say(c.id)].filter(Boolean).join('\n\n')});
};
const magic=c=>{
  const f=c.fields;
  const type=f.category?plain(f.category):/\bstaff\b/.test(plain(tail(c.id)))?'staff':/\brod\b/.test(plain(tail(c.id)))?'rod':c.appliesTo?.type==='gear'?'ammunition':c.appliesTo?.type;
  return compact({...book,type,rarity:plain(f.rarity),attunement:attunement(f),charges:charges(f),weight:f.weight,description:say(c.id)});
};
/** "{base} +1" stands for any weapon, so its own id says what it is: Weapon +1. */
function itemName(c){
  const name=nameOf(c.id);
  if(!name.includes('{base}'))return name;
  const plus=/^(.*)-plus-(one|two|three)$/.exec(tail(c.id));
  return plus?title(plus[1])+' +'+{one:1,two:2,three:3}[plus[2]]:title(tail(c.id));
}

const entities=[];
const add=(c,entityType,data,name=nameOf(c.id))=>entities.push({slug:'srd-'+entityType+'-'+tail(c.id),name,entityType,data});
for(const c of content){
  const wondrous=c.id.startsWith('magic-items.');
  if(c.type==='monster')add(c,'monster',monster(c));
  else if(c.type==='spell')add(c,'spell',spell(c));
  else if(c.type==='weapon')add(c,'weapon',weapon(c));
  else if(c.type==='armor')add(c,'armor',armor(c));
  else if(wondrous&&(c.type==='magicItem'||c.type==='template')&&c.fields?.rarity)add(c,'item',magic(c),itemName(c));
  else if(['gear','tool','mount','vehicle'].includes(c.type))add(c,'item',goods(c));
}
for(const [name,description] of Object.entries(conditions))entities.push({slug:'srd-condition-'+name.toLowerCase(),name,entityType:'condition',data:{...book,description}});

const slugs=new Set(entities.map(e=>e.slug));
if(slugs.size!==entities.length)throw Error('Two entries share a slug.');
const out=path.join(here,'../public/starter/srd.json.gz');
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,gzipSync(JSON.stringify({entities}),{level:9}));
const count={};
for(const e of entities)count[e.entityType]=(count[e.entityType]??0)+1;
console.log(count,Math.round(fs.statSync(out).size/1024)+' KB');

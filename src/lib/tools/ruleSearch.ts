// Reading and searching the rule notes in the shared library.

/** A rule note without its frontmatter, repeated title, breadcrumb callout and unwritten house ruling. */
export function ruleBody(raw:string){
  return raw.replace(/\r\n/g,'\n')
    .replace(/^---\n[\s\S]*?\n---\s*/,'')
    .replace(/^#\s+.*\n+/,'')
    .replace(/^> \[!rules[^\n]*\n(?:>[^\n]*\n)*\s*/,'')
    .replace(/\n*^## House ruling\s+\*None yet\.[^\n]*\*\s*$/m,'')
    .trim();
}

export interface RuleNote {text:string;source:string;ruled:boolean}
/** What the list needs to know about a rule note. `ruled` means the DM wrote a house ruling in it. */
export function readRule(raw:string):RuleNote{
  const body=ruleBody(raw);
  return {text:plain(body),source:/^source:\s*"?(.*?)"?\s*$/m.exec(/^---\r?\n[\s\S]*?\r?\n---/.exec(raw)?.[0]??'')?.[1]??'',ruled:/^## House ruling/m.test(body)};
}

/** The rules without double-ups. "Attunement (Core Rules)" repeats "Attunement", and "Explosive" repeats "Explosives",
 *  but "Vehicle (Air)" and "Vehicle (Land)" are two rules. An older book gives way to the 2024 one, then the fuller text wins.
 *  A note with a house ruling always stays. */
export function withoutRepeats<T extends {name:string}>(rules:T[],read:(rule:T)=>RuleNote|undefined):T[]{
  const single=(name:string)=>normal(name).replace(/s$/,'');
  const names=new Set(rules.map(r=>single(r.name)));
  const topic=(name:string)=>{
    const bare=single(name.replace(/\s*\([^)]*\)$/,''));
    return names.has(bare)?bare:single(name);
  };
  const worth=(r:T)=>{
    const note=read(r);
    return note?.text?(!note.source||note.source.includes('2024')?1e7:0)+note.text.length:0;
  };
  const best=new Map<string,T>();
  for(const r of rules){
    const key=topic(r.name),held=best.get(key);
    if(!held||worth(r)>worth(held))best.set(key,r);
  }
  return rules.flatMap(r=>{
    if(best.get(topic(r.name))!==r)return read(r)?.ruled?[r]:[];
    // On its own it no longer needs the label that told the two apart.
    const bare=r.name.replace(/\s*\([^)]*\)$/,'');
    return [bare!==r.name&&names.has(single(bare))?{...r,name:bare}:r];
  });
}

/** Markdown as one run of plain words. */
export function plain(md:string){
  return md
    .replace(/!\[\[[^\]]*\]\]/g,' ')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g,'$1')
    .replace(/^[ \t]*>[ \t>]*(\[![^\]]*\][+-]?)?/gm,'')
    .replace(/^\s*\|?[\s:|-]+\|[\s:|-]*$/gm,' ')
    .replace(/^#+\s+(.*)$/gm,'$1.')
    .replace(/^\s*[-*]\s+/gm,'')
    .replace(/\\?\|/g,' ')
    .replace(/[*`]|(?<!\w)_|_(?!\w)|==/g,'')
    .replace(/\s+/g,' ').trim();
}

export const normal=(s:string)=>s.toLowerCase().replace(/[’']/g,'').replace(/[-_]/g,' ').trim();
export const wordsOf=(q:string)=>normal(q).split(/\s+/).filter(Boolean);

const escaped=(w:string)=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
/** Matches from the start of a word, so "cover" doesn't find "recover". */
const begins=(w:string)=>new RegExp('(?<![a-z0-9])'+escaped(w),'i');
const MENTION=5;
export const mentionOnly=(rank:number)=>rank===MENTION;

/** 0 to 2 match on the name, 3 and 4 need the text for some words, 5 is only a mention. -1 is no match. */
export function rankRule(name:string,meta:string,text:string,query:string){
  const words=wordsOf(query),n=normal(name),whole=words.join(' ');
  if(!whole||n===whole)return 0;
  if(n.startsWith(whole))return 1;
  const rest=words.filter(w=>!n.includes(w));
  if(!rest.length)return 2;
  const m=normal(meta);
  if(rest.every(w=>m.includes(w)))return rest.length<words.length?2:3;
  if(!rest.every(w=>m.includes(w)||begins(w).test(text)))return -1;
  if(rest.length===words.length)return MENTION;
  // "falling damage" is more likely about Falling than about Damage.
  return n.includes(words[0])?3:4;
}

export type Piece={text:string;hit:boolean};
/** The part of the text that answers the search, with the words found in it marked. */
export function excerpt(text:string,query:string,name='',size=130):Piece[]{
  const words=wordsOf(query);
  // Words already in the name don't need explaining, so look for the others first.
  const wanted=[...words.filter(w=>!normal(name).includes(w)),...words].map(w=>text.search(begins(w))).find(i=>i>=0);
  let from=0;
  if(wanted!==undefined){
    const at=wanted;
    if(at>size*0.6){
      from=at-Math.floor(size*0.35);
      const space=text.indexOf(' ',from);
      from=space<0||space>=at?at:space+1;
    }
  }
  let to=Math.min(text.length,from+size);
  if(to<text.length){const space=text.lastIndexOf(' ',to);if(space>from+size/2)to=space}
  const shown=(from?'… ':'')+text.slice(from,to)+(to<text.length?' …':'');
  if(!words.length)return [{text:shown,hit:false}];
  const find=new RegExp('((?<![a-z0-9])(?:'+words.map(escaped).sort((a,b)=>b.length-a.length).join('|')+'))','gi');
  return shown.split(find).map((t,i)=>({text:t,hit:i%2===1})).filter(p=>p.text);
}

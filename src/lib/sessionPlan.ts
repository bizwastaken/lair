import type {PageSummary} from './types';
import {WIKILINK} from './links.ts';

export interface PlanLine {id:string; text:string; done:boolean}
export interface SessionPlan {
  title:string;
  day:string;
  opening:string;
  secrets:string;
  scenes:PlanLine[];
  tasks:PlanLine[];
  refs:string[];
}

export interface Draft { layout?:string; title:string; day:string; body:string }

// Old campaigns used a structured form. Only include sections that contain work.
export function readDraft(plan:SessionPlan|Draft|null|undefined, pages:ReadonlyMap<string,PageSummary>,today:string):Draft {
  if(!plan)return {title:'',day:today,body:''};
  if('body' in plan)return {...plan};
  const notes=plan.refs.flatMap(id=>pages.get(id)??[]);
  const link=(p:PageSummary)=>'[['+p.title+']]';
  const scenes=plan.scenes.filter(s=>s.text.trim()).map((s,i)=>(i+1)+'. '+s.text.trim());
  const tasks=plan.tasks.filter(t=>t.text.trim()).map(t=>'- ['+(t.done?'x':' ')+'] '+t.text.trim());
  const secrets=(plan.secrets??'').split(/\r?\n/).map(line=>line.trim()).filter(Boolean)
    .map(line=>'> [!secret] Secret or clue\n> '+line);
  const sections=[
    ...(plan.opening.trim()?['## Opening scene\n\n'+plan.opening]:[]),
    ...(scenes.length?['## Scenes\n\n'+scenes.join('\n')]:[]),
    ...(secrets.length?['## Secrets and clues\n\n'+secrets.join('\n\n')]:[]),
    ...(tasks.length?['## Preparation\n\n'+tasks.join('\n')]:[]),
    ...(notes.length?['## References\n\n'+notes.map(p=>'- '+link(p)).join('\n')]:[]),
  ];
  return {title:plan.title,day:plan.day,body:sections.join('\n\n')};
}

export function sessionTitle(count:number, titles:ReadonlyMap<string,PageSummary>){
  let number=count+1;
  while(titles.has('session '+number))number++;
  return 'Session '+number;
}

export function planNote(draft:Draft, fallback:string, quests:PageSummary[]){
  return {
    subtype:'',title:draft.title.trim()||fallback,body:draft.body,
    props:{status:'Planned','fc-date':draft.day,quests:quests.map(p=>'[['+p.title+']]')}
  };
}

// Bring forward only genuine checklist entries. Ignore examples and template prompts.
export function openTasks(source:string,draft:string){
  function tasks(text:string,includeDone:boolean){
    const rows=new Set<string>();
    let fence='';
    for(const line of text.replace(/%%[\s\S]*?%%/g,'').split(/\r?\n/)){
      if(fence){
        if(line.trim().startsWith(fence)&&!line.trim().replaceAll(fence[0],''))fence='';
        continue;
      }
      const start=/^\s*(`{3,}|~{3,})/.exec(line);
      if(start){fence=start[1];continue}
      const item=/^\s*(?:[-+*]|\d+[.)])\s+\[([ xX])\]\s+(.+?)\s*$/.exec(line);
      if(item && (includeDone||item[1]===' ') && item[2].trim())rows.add(item[2].trim());
    }
    return rows;
  }
  const used=tasks(draft,true);
  return [...tasks(source,false)].filter(task=>!used.has(task));
}

// The headings with something written under them, for a glance at a session.
export function outline(body:string){
  const rows:string[]=[];
  let heading='',fence=false;
  for(const line of body.replace(/%%[\s\S]*?(?:%%|$)/g,'').split(/\r?\n/)){
    if(/^\s*(?:```|~~~)/.test(line))fence=!fence;
    const title=!fence&&/^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if(title){if(title[1].length<4)heading=title[2];continue}
    // An empty callout or table left over from a template is not writing yet.
    if(!heading||!line.replace(/^[\s>]*(?:\[![\w-]+\][+-]?.*)?/,'').replace(/[\s|:\-*[\]\d.]/g,''))continue;
    rows.push(heading);
    heading='';
  }
  return rows;
}

/** What to show of a plan: its written headings, or its first lines when it has none yet. */
export function glance(body:string){
  const headings=outline(body);
  return headings.length?headings:body.replace(/%%[\s\S]*?(?:%%|$)/g,'').split(/\r?\n/)
    .map(line=>line.replace(/^[\s>]*(?:\[![\w-]+\][+-]?)?\s*(?:#{1,6}\s+)?(?:[-*+]\s+)?(?:\[.\]\s+)?/,'').replace(WIKILINK,(_,name,alias)=>alias||name).trim()).filter(Boolean);
}

export interface SessionRow {page:PageSummary;planned:boolean;body:string}
/** The session being prepared and the last one played, from the notes' own status. */
export function sessionDesk(sessions:PageSummary[],sources:[id:string,status:string,body:string][]){
  const notes=new Map(sources.map(s=>[s[0],s]));
  const rows:SessionRow[]=sessions.filter(p=>notes.has(p.id)).map(page=>{
    const [,status,body]=notes.get(page.id)!;
    return {page,body,planned:/^(?:planned|planning|prep|upcoming|draft)$/i.test(status.trim())};
  });
  return {next:rows.find(r=>r.planned),last:rows.find(r=>!r.planned)};
}

/** A note without prompts, empty callouts, empty tables and headings nobody has written under, for reading at the table. */
export function written(body:string){
  const blank=(text:string)=>!text.replace(/[\s|:\-*[\]\d.>]/g,'');
  const blocks=body.replace(/\r\n/g,'\n').replace(/%%[\s\S]*?(?:%%|$)/g,'').split(/(\n{2,}|(?<=^#{1,6} .*)\n|\n(?=#{1,6} ))/m)
    .map(b=>b.trim()).filter(Boolean).filter(b=>{
      const lines=b.split('\n');
      if(/^> *\[!/.test(b))return lines.length===1||!blank(lines.slice(1).join(''));
      if(b.startsWith('|')&&lines.length>1&&blank(lines[1]))return !blank(lines.slice(2).join(''));
      return true;
    });
  const depth=(b:string|undefined)=>/^(#{1,6}) .*$/.exec(b??'')?.[1].length??0;
  // From the end, so a heading whose subheadings were all dropped goes too.
  const kept:string[]=[];
  for(const b of blocks.reverse()){
    const level=depth(b),next=kept[0];
    if(level&&(!next||depth(next)&&depth(next)<=level))continue;
    kept.unshift(b);
  }
  return kept.join('\n\n');
}

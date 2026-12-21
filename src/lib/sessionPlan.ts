import type {PageSummary} from './types';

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

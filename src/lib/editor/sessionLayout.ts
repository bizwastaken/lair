import {headings} from './sections.ts';

export const sceneBasics="> [!read-aloud] Read aloud\n> \n\n- **Who's there:** \n- **What's there:** ";
export const sessionLayouts=[['page','One long page'],['side','Side list'],['scene','Scene by scene'],['fold','Folded sections']] as const;
export type SessionLayout=typeof sessionLayouts[number][0];
export function sessionLayout(value:unknown):SessionLayout {
  return value==='side'||value==='scene'||value==='fold'?value:'page';
}
export function sessionSections(body:string){
  const outline=headings(body);
  const sceneGroups=new Set(outline.filter(h=>h.parent===-1&&/^scenes$/i.test(h.text)).map(h=>h.start));
  const breaks=outline.filter(h=>h.parent===-1||sceneGroups.has(h.parent));
  const groupLabels=new Map<number,string>();
  const sections=breaks.flatMap((h,i)=>{
    const to=breaks[i+1]?.start??body.length;
    const intro=body.slice(h.body,to).trim();
    if(sceneGroups.has(h.start)&&breaks[i+1]?.parent===h.start&&(!intro||/^%%\?(?:(?!%%)[\s\S])*%%$/.test(intro))){
      groupLabels.set(h.start,h.text);
      return [];
    }
    return [{
      title:h.text,from:h.start,to,
      groupLabel:breaks[i-1]?.start===h.parent?groupLabels.get(h.parent):undefined,
      nested:sceneGroups.has(h.parent),
      scene:sceneGroups.has(h.parent)?!/^escalation$/i.test(h.text):/^scene\s+\d+\b|^route\s+[a-z]\b|^climax$/i.test(h.text)
    }];
  });
  const firstHeading=breaks[0]?.start??0;
  if(sections.length&&body.slice(0,firstHeading).trim()){
    sections.unshift({title:'Overview',from:0,to:firstHeading,nested:false,scene:false,groupLabel:undefined});
  }
  return sections;
}
export function completedSession(subtype:string,status:unknown){
  return [subtype,status].some(value=>typeof value==='string'&&/^(?:completed|played|finished|done)(?:\s+session)?$/i.test(value.trim()));
}

/** Insert a heading without changing the surrounding Markdown or its scene hierarchy. */
export function insertSessionSection(body:string,current:number|undefined,title:string,scene:boolean){
  const outline=headings(body);
  const top=outline.filter(h=>h.parent===-1);
  const group=top.find(h=>/^scenes$/i.test(h.text));
  const active=outline.find(h=>h.start===current);
  const section=top.find(h=>active&&h.start<=active.start&&active.start<h.end);
  const mainLevel=section?.level??top.at(-1)?.level??2;
  const parent=scene&&group&&active?.parent===group.start?active:undefined;
  const at=scene&&group?(parent?.end??group.end):(section?.end??body.length);
  const before=body.slice(0,at),after=body.slice(at);
  const gap=!before||before.endsWith('\n\n')?'':before.endsWith('\n')?'\n':'\n\n';
  const childLevel=group?(outline.find(h=>h.parent===group.start)?.level??group.level+1):mainLevel+1;
  const groupHeading=scene&&!group?'#'.repeat(Math.min(mainLevel,5))+' Scenes\n\n':'';
  const heading='#'.repeat(scene?Math.min(childLevel,6):mainLevel)+' '+title.replace(/\s+/g,' ').replace(/#/g,'\\#');
  const from=at+gap.length+groupHeading.length;
  const content=scene?sceneBasics:'';
  const caret=heading.length+2+(scene?content.indexOf('\n> ')+3:0);
  return {body:before+gap+groupHeading+heading+'\n\n'+content+'\n\n'+after,from,caret};
}

// Only link a unique destination. Prefer an explicit "Next: Title" cell,
// then a scene mentioned in the instructions before the final destination.
export function routeTarget(cells:string[],titles:string[]){
  const matches=(line:string)=>titles.flatMap((title,i)=>{
    const text=line.toLowerCase(),name=title.trim().toLowerCase();
    const at=text.indexOf(name);
    return name&&at>=0&&!/[\p{L}\p{N}]/u.test(text[at-1]??'')&&!/[\p{L}\p{N}]/u.test(text[at+name.length]??'')?[i]:[];
  });
  const next=cells.find(c=>/^next\s*:/i.test(c));
  const exact=next?.replace(/^next\s*:\s*/i,'').trim().toLowerCase();
  if(exact){
    const ids=titles.flatMap((t,i)=>t.toLowerCase()===exact?[i]:[]);
    if(ids.length)return ids.length===1?ids[0]:-1;
  }
  for(const line of cells){
    const ids=matches(line);
    if(ids.length)return ids.length===1?ids[0]:-1;
  }
  if(next){
    const ids=titles.flatMap((title,i)=>{
      const last=title.toLowerCase().split(/\s+/).at(-1)??'';
      return last.length>=4&&next.toLowerCase().includes('the '+last)&&next.toLowerCase().split(/[^\p{L}\p{N}]+/u).includes(last)?[i]:[];
    });
    if(ids.length===1)return ids[0];
  }
  return -1;
}

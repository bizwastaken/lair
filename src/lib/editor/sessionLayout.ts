import {headings} from './sections.ts';

export const sessionLayouts=[['page','One long page'],['side','Side list'],['scene','Scene by scene']] as const;
export type SessionLayout=typeof sessionLayouts[number][0];
export function sessionLayout(value:unknown):SessionLayout {
  return value==='side'||value==='scene'?value:'page';
}
export function sessionSections(body:string){
  const outline=headings(body);
  const sceneGroups=new Set(outline.filter(h=>h.parent===-1&&/^scenes$/i.test(h.text)).map(h=>h.start));
  const breaks=outline.filter(h=>h.parent===-1||sceneGroups.has(h.parent));
  const sections=breaks.map((h,i)=>({
    title:h.text,from:h.start,to:breaks[i+1]?.start??body.length,
    nested:sceneGroups.has(h.parent),
    scene:sceneGroups.has(h.parent)?!/^escalation$/i.test(h.text):/^scene\s+\d+\b|^route\s+[a-z]\b|^climax$/i.test(h.text)
  }));
  if(sections.length&&body.slice(0,sections[0].from).trim()){
    sections.unshift({title:'Overview',from:0,to:sections[0].from,nested:false,scene:false});
  }
  return sections;
}
export function completedSession(subtype:string,status:unknown){
  return [subtype,status].some(value=>typeof value==='string'&&/^(?:completed|played|finished|done)(?:\s+session)?$/i.test(value.trim()));
}

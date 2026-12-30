// A view over the headings in one Markdown note. Missing prep sections stay
// virtual until the GM writes in them. Keep custom and repeated headings intact.
import {cut,glue,contain,content,question,roleOf,type Part} from './oneShot.ts';

export const prepSteps=[
  {id:'party',label:'Party Review',hint:'Whose goal, fear or unfinished business could matter today?'},
  {id:'opening',label:'Strong Start',hint:'What happens immediately, and what choice does it give the party?'},
  {id:'scenes',label:'Potential Scenes',hint:'Jot down a few situations the party might face, in any order.'},
  {id:'secrets',label:'Secrets and Clues',hint:'What could the party discover, wherever they decide to go?'},
  {id:'locations',label:'Fantastic Locations',hint:'Name a place. What can the party see, hear or interact with there?'},
  {id:'people',label:'Important NPCs',hint:'Who wants something from the party? Give them a motive and a memorable detail.'},
  {id:'monsters',label:'Relevant Monsters',hint:'Which creatures belong here? What might make them fight or retreat?'},
  {id:'rewards',label:'Rewards',hint:'What could the party earn, learn or gain access to?'}
] as const;

type Step=typeof prepSteps[number]['id'];
export interface Section {key:string;label:string;hint:string;index:number;heading?:string}
export function prepKey(name:string):Step|undefined{
  const role=roleOf(name);
  if(role==='opening'||role==='scenes'||role==='people'||role==='secrets')return role;
  if(/^(party review|player characters|review the characters)$/i.test(name))return 'party';
  if(/^(?:fantastic )?locations$/i.test(name))return 'locations';
  if(/^(?:relevant )?(monsters|creatures)$/i.test(name))return 'monsters';
  if(/^(?:magic item )?(rewards|treasure)$/i.test(name))return 'rewards';
}
export function sections(body:string,editingLead=false){
  const c=cut(body,2);
  const prep:Section[]=prepSteps.map(s=>({key:s.id,label:s.label,hint:s.hint,index:-1}));
  const other:Section[]=[];
  if(editingLead||c.lead.trim()||!c.parts.length)other.push({key:'lead',label:'Notes',hint:'Write your session notes here.',index:-1});
  c.parts.forEach((p,index)=>{
    const entry=prep.find(s=>s.key===prepKey(p.name));
    if(entry&&entry.index<0){
      entry.index=index;
      entry.hint=question(p.text)||entry.hint;
    }else{
      const n=c.parts.slice(0,index).filter(a=>a.name===p.name).length;
      other.push({key:'other:'+n+':'+p.name,label:p.name+(n?' ('+(n+1)+')':''),hint:question(p.text),index});
    }
  });
  return {prep,other};
}

export function firstSection(body:string){
  const {prep,other}=sections(body);
  if(prep.some(s=>s.key==='opening'&&s.index>=0))return 'opening';
  if(body.trim()&&other[0]?.key==='lead')return 'lead';
  return [...prep,...other].find(s=>s.index===0)?.key??'opening';
}

export function readSection(body:string,s:Section){
  const c=cut(body,2);
  if(s.key==='lead')return c.lead.trimEnd();
  const text=c.parts[s.index]?.text??'';
  return content(s.key==='scenes'?cut(text,3).lead:text);
}
export function writeSection(body:string,s:Section,value:string){
  if(value===readSection(body,s))return body;
  const c=cut(body,2);
  if(s.key==='lead'){
    const lead=contain(value.trimEnd(),3);
    return glue({...c,lead:lead&&c.parts.length?lead+'\n':lead,bare:!lead});
  }
  let at=s.index;
  if(at<0){
    if(!value.trim())return body;
    const order=(key?:string)=>prepSteps.findIndex(v=>v.id===key);
    const rank=order(s.key);
    const next=rank<0?-1:c.parts.findIndex(p=>order(prepKey(p.name))>rank);
    at=next<0?c.parts.length:next;
    const heading=s.heading??s.label;
    const added:Part={line:'## '+heading,name:heading,text:''};
    if(!c.parts.length&&!c.lead.trim()){c.lead='';c.bare=true}
    c.parts.splice(at,0,added);
  }
  const part=c.parts[at];
  if(s.key==='scenes'){
    const group=cut(part.text,3);
    const prompt=question(group.lead);
    const lead=[prompt?'%%? '+prompt+' %%':'',contain(value.trimEnd(),4)].filter(Boolean).join('\n\n');
    part.text=glue({...group,lead:lead?lead+'\n':'',bare:!lead});
  }else{
    const prompt=question(part.text);
    part.text=[prompt?'%%? '+prompt+' %%':'',contain(value.trimEnd(),3)].filter(Boolean).join('\n\n')+'\n';
  }
  return glue(c);
}

// Conditions a DM adds for one campaign, beside the ones in the rules. Saved with the campaign.
export interface OwnCondition {name:string;text:string}
export const NAME_LENGTH=40;
const same=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();

/** What the campaign has saved, leaving out anything unreadable. */
export function readOwn(value:unknown):OwnCondition[]{
  if(!Array.isArray(value))return [];
  return value.filter(c=>c&&typeof c.name==='string'&&c.name.trim()).map(c=>({name:c.name,text:typeof c.text==='string'?c.text:''}));
}
/** Why a name can't be used, or '' when it can. `was` is the condition being edited. */
export function nameProblem(name:string,taken:string[],was=''):string{
  if(!name.trim())return 'Enter a name.';
  return taken.some(t=>t!==was&&same(t,name))?'There is already a condition with that name.':'';
}
export function withOwn(list:OwnCondition[],next:OwnCondition,was=''):OwnCondition[]{
  const entry={name:next.name.trim().slice(0,NAME_LENGTH),text:next.text.trim()};
  const rest=was?list.map(c=>c.name===was?entry:c):[...list,entry];
  return rest.sort((a,b)=>a.name.localeCompare(b.name));
}
type Row={conditions:string[];timers?:Record<string,unknown>};
/** Carries a new name to a creature that has the condition, or takes the condition off when there is none. */
export function renameOn(row:Row,was:string,name?:string):boolean{
  if(!row.conditions.includes(was))return false;
  row.conditions=name?row.conditions.map(c=>c===was?name:c):row.conditions.filter(c=>c!==was);
  const timer=row.timers?.[was];
  if(row.timers&&timer){delete row.timers[was];if(name)row.timers[name]=timer}
  return true;
}

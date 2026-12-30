import type {Page} from './types';
import {linkTitle,WIKILINK} from './links.ts';
import {splitSections} from './templates.ts';

// Each list item is a goal of its own. Lines of plain writing run on as one.
function readable(text:string){
  const goals:string[]=[];
  let prose=false;
  for(const line of text.replace(/%%[\s\S]*?%%/g,'').split(/\r?\n/)){
    if(!line.trim()||/^\s*(?:[-*]\s+\[x\]|>|\*\*[^*]+\*\*:?\s*$|[-*]\s*(?:\[ \])?\s*$)/i.test(line)){prose=false;continue}
    const item=/^\s*[-*]\s+(?:\[ \]\s+)?/;
    const words=line.replace(item,'').replace(WIKILINK,(_,title,alias)=>alias||title).trim();
    if(prose&&!item.test(line))goals[goals.length-1]+=' '+words;
    else goals.push(words);
    prose=!item.test(line);
  }
  return goals;
}

// The Party overview and Notepad share the same reading of a character's note.
export function personalGoals(note: Pick<Page,'body'|'props'> | null):string[] {
  if(!note)return [];
  const fact=(key:string)=>linkTitle(String(note.props[key]??'').trim());
  const direct=fact('objective')||fact('goal');
  if(direct)return readable(direct);
  // An untouched template section holds only labels and empty boxes. Try the next one.
  for(const s of splitSections(note.body)){
    if(!/^#{1,3}\s+(unfinished business|personal goals?|goals?|objectives?)\s*$/i.test(s.heading))continue;
    const goals=readable(s.content);
    if(goals.length)return goals;
  }
  return [];
}
export const personalGoal=(note: Pick<Page,'body'|'props'> | null)=>personalGoals(note).join(' · ');

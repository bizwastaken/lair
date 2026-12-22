import type {Page} from './types';
import {linkTitle,WIKILINK} from './links.ts';
import {splitSections} from './templates.ts';

const readable=(text:string)=>text.replace(/%%[\s\S]*?%%/g,'').split(/\r?\n/)
  .filter(line=>!/^\s*(?:[-*]\s+\[x\]|>|\*\*[^*]+\*\*:?\s*$|[-*]\s*(?:\[ \])?\s*$)/i.test(line))
  .map(line=>line.replace(/^\s*[-*]\s+(?:\[ \]\s+)?/,'')).join(' ').replace(WIKILINK,(_,title,alias)=>alias||title).trim();

// The Party overview and Notepad share the same reading of a character's note.
export function personalGoal(note: Pick<Page,'body'|'props'> | null) {
  if(!note)return '';
  const fact=(key:string)=>linkTitle(String(note.props[key]??'').trim());
  const direct=fact('objective')||fact('goal');
  if(direct)return readable(direct);
  // An untouched template section holds only labels and empty boxes. Try the next one.
  for(const s of splitSections(note.body)){
    if(!/^#{1,3}\s+(unfinished business|personal goals?|goals?|objectives?)\s*$/i.test(s.heading))continue;
    const text=readable(s.content);
    if(text)return text;
  }
  return '';
}

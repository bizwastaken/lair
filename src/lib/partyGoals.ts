import type {Page} from './types';
import {linkTitle,WIKILINK} from './links.ts';
import {splitSections} from './templates.ts';

// The Party overview and Notepad share the same reading of a character's note.
export function personalGoal(note: Pick<Page,'body'|'props'> | null) {
  if(!note)return '';
  const fact=(key:string)=>linkTitle(String(note.props[key]??'').trim());
  const section=splitSections(note.body).find(s=>/^#{1,3}\s+(unfinished business|personal goals?|goals?|objectives?)\s*$/i.test(s.heading)&&s.content.trim());
  const text=fact('objective')||fact('goal')||section?.content||'';
  return text.replace(/%%[\s\S]*?%%/g,'').split(/\r?\n/).filter(line=>!/^\s*(?:[-*]\s+\[x\]|>)/i.test(line))
    .map(line=>line.replace(/^\s*[-*]\s+(?:\[ \]\s+)?/,'')).join(' ').replace(WIKILINK,(_,title,alias)=>alias||title).trim();
}

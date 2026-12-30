import type {PageSummary} from './types';

/** The next free number: Session 4 after three sessions. */
export function sessionTitle(count:number, titles:ReadonlyMap<string,PageSummary>){
  let number=count+1;
  while(titles.has('session '+number))number++;
  return 'Session '+number;
}

const natural=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
/** Newest session first: by the number its name starts with, such as "10. The Mill" or "Session 10". Those without one follow, by date and then name. */
export function newestFirst(a:Pick<PageSummary,'title'|'date'>,b:Pick<PageSummary,'title'|'date'>){
  const number=(title:string)=>Number(/^\s*(?:session|episode|chapter|part)?\s*#?(\d+)/i.exec(title)?.[1]??-1);
  return number(b.title)-number(a.title)||natural.compare(b.date??'',a.date??'')||natural.compare(b.title,a.title);
}

export interface SessionRow {page:PageSummary;planned:boolean;body:string}
/** The next session and the last one played, from the notes' own status. */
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

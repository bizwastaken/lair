// The list of notes kept in memory, updated one note at a time so a save never re-reads the whole campaign.
import type {Page,PageSummary} from './types';

// Text as SQLite's json_extract gives it. Keep in step with list_pages in db.rs.
const text=(v:unknown)=>v==null?'':typeof v==='object'?JSON.stringify(v):String(v);

export function summaryOf(p:Page):PageSummary{
  const {id,type_id,title,subtype,parent_id,icon,banner,summary,pinned,updated}=p;
  return {id,type_id,title,subtype,parent_id,icon,banner,summary,pinned,updated,
    ...(!p.body&&!banner&&summary?.includes(' · CR ')?{stat_only:true}:{}),
    handout:!!p.props._handout&&typeof p.props._handout==='object'&&!Array.isArray(p.props._handout),
    date:text(p.props['fc-date']),end:text(p.props['fc-end']),obsidian_path:text(p.props.obsidian_path)};
}

/** Order of list_pages in db.rs: by title, where only A to Z ignore capitals. */
const key=(title:string)=>title.replace(/[A-Z]/g,c=>c.toLowerCase());

/** The list with this note's newest version in its place. The list passed in is left alone. */
export function withPage(pages:PageSummary[],page:Page):PageSummary[]{
  const next=summaryOf(page),at=pages.findIndex(p=>p.id===page.id);
  if(at>=0&&pages[at].title===next.title)return pages.map((p,i)=>i===at?next:p);
  const rest=pages.filter(p=>p.id!==page.id),title=key(next.title);
  const to=rest.findIndex(p=>key(p.title)>title);
  rest.splice(to<0?rest.length:to,0,next);
  return rest;
}

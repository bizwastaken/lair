// Layouts change the section picker, never the Markdown in a saved note.
// Built-in roles keep their identities even when their display names change.
import {firstSection, prepKey, sections, type Section} from './sessionPrep.ts';

export const layoutKey='sessionPrepLayoutV1';
export interface Item {
  key:string;
  label?:string;
  hint?:string;
  hidden?:boolean;
  added?:string; // Original heading for a custom section, even before it has text.
}
export interface Layout {items:Item[]; start?:string}
export interface Layouts {book?:Layout; notes?:Record<string,Layout>}
export function layouts(value:unknown):Layouts{
  return value&&typeof value==='object'?value as Layouts:{};
}
export const layoutFor=(saved:Layouts,id:string)=>saved.notes?.[id]??saved.book;

export function changeLayout(saved:Layouts,id:string,next:Layout|undefined,book:boolean):Layouts{
  const notes={...saved.notes};
  if(book||!next)delete notes[id];
  else notes[id]=next;
  if(!book)return {...saved,notes};
  if(!next)return {notes};
  // A campaign session may lack a one-shot's Premise, or vice versa. Retain
  // its preferences without making that heading appear on unrelated notes.
  const items=next.items.slice();
  for(const [i,item] of (saved.book?.items??[]).entries()){
    if(!item.added&&!items.some(s=>s.key===item.key))items.splice(i,0,item);
  }
  return {notes,book:{...next,items}};
}

export interface Row extends Section {hidden?:boolean;added?:string}
export function layoutRows(body:string,layout?:Layout,editingLead=false):Row[]{
  const {prep,other}=sections(body,editingLead);
  const pending=new Map([...prep,...other].map(s=>[s.key,s]));
  const rows:Row[]=[];
  for(const item of layout?.items??[]){
    const original=pending.get(item.key);
    // A heading from a different note is not a new section in this one.
    if(!original&&!item.added)continue;
    pending.delete(item.key);
    const label=original?.label??item.added!;
    rows.push({key:item.key,index:original?.index??-1,heading:label,
      label:item.label||label,hint:item.hint??original?.hint??'',
      hidden:item.hidden,added:item.added});
  }
  return [...rows,...pending.values()];
}

export function startAt(body:string,layout?:Layout){
  if(!layout)return firstSection(body);
  const visible=layoutRows(body,layout).filter(s=>!s.hidden);
  if(layout.start==='all'||visible.some(s=>s.key===layout.start))return layout.start!;
  return visible[0]?.key??'all';
}

export function layoutError(rows:Row[]){
  const seen=new Set<string>(['full note']);
  for(const row of rows){
    const label=row.label.trim().toLowerCase();
    if(!label)return 'Enter a name for each section.';
    if(seen.has(label))return 'Give each section a different name.';
    seen.add(label);
    if(row.key.startsWith('new:')&&(prepKey(label)||rows.some(s=>s.key.toLowerCase()==='other:0:'+label))){
      return 'That heading already exists. Show or rename the existing section instead.';
    }
  }
  return '';
}

// Persist only overrides. Each note keeps its own prompts and other headings.
export function makeLayout(body:string,rows:Row[],start:string):Layout{
  const base=new Map(layoutRows(body).map(s=>[s.key,s]));
  const items=rows.map(row=>{
    const label=row.label.trim();
    const added=row.key.startsWith('new:')?label:row.added;
    const key=added?'other:0:'+added:row.key;
    const original=base.get(key);
    const item:Item={key};
    if(added)item.added=added;
    if(label!==(original?.label??added))item.label=label;
    if(row.hint.trim()!==(original?.hint??''))item.hint=row.hint.trim();
    if(row.hidden)item.hidden=true;
    return item;
  });
  const index=rows.findIndex(s=>s.key===start&&!s.hidden);
  return {items,start:start==='all'||index<0?'all':items[index].key};
}

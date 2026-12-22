import type {PageSummary} from './types';
import {extractLinks} from './links.ts';
import {groups,planLine,type Kind,type Thread} from './threads.ts';

// Replies to threads. Open threads are read from the notes, so only what the DM
// writes here is stored (setting `threadLogV1`), keyed by the thread's own key.
export const LOG_KEY='threadLogV1';
export const topicGroups={Thread:['Your threads','message-square'],...groups} as const;
export type TopicKind=Kind|'Thread';
export interface Post {id:string;at:number;day:string;text:string;edited?:boolean}
export interface Log {title:string;kind:TopicKind;note?:string;at:number;posts:Post[]}
export type Logs=Record<string,Log>;
export interface Topic {
  key:string;
  kind:TopicKind;
  title:string;
  detail:string;
  note?:PageSummary;
  days?:number;
  posts:Post[];
  /** When this thread last changed: its latest reply, or an edit to its note. */
  active:number;
  /** Started here, not read from a note. */
  own:boolean;
  /** The note no longer lists this line, but its replies are kept. */
  gone:boolean;
  source?:Thread;
}

const last=(posts:Post[])=>posts.at(-1)?.at??0;

/** `loaded` is false until the notes are read, so nothing is called finished too early. */
export function buildTopics(threads:Thread[],logs:Logs,pages:ReadonlyMap<string,PageSummary>,loaded:boolean):Topic[]{
  const found=new Set(threads.map(t=>t.key));
  const topics:Topic[]=threads.map(t=>{
    const posts=logs[t.key]?.posts??[];
    return {key:t.key,kind:t.kind,title:t.text,detail:t.detail,note:t.note,days:t.days,posts,
      active:Math.max(last(posts),t.note.updated),own:false,gone:false,source:t};
  });
  for(const [key,log] of Object.entries(logs)){
    if(found.has(key))continue;
    const own=log.kind==='Thread';
    if(!own&&(!loaded||!log.posts.length))continue;
    const note=log.note?pages.get(log.note):undefined;
    topics.push({key,kind:log.kind,title:log.title,detail:note?.title??'',note,posts:log.posts,
      active:Math.max(last(log.posts),log.at),own,gone:!own});
  }
  // Events stay in date order. Everything else puts the latest activity first.
  return topics.sort((a,b)=>(a.days??Infinity)-(b.days??Infinity)||b.active-a.active||a.title.localeCompare(b.title));
}

export function startThread(logs:Logs,title:string,id:string,at:number,note?:string):Logs{
  return {...logs,['own:'+id]:{title:title.trim(),kind:'Thread',at,posts:[],...(note?{note}:{})}};
}
export function addPost(logs:Logs,topic:Topic,post:Post):Logs{
  const log=logs[topic.key]??{title:topic.title,kind:topic.kind,note:topic.note?.id,at:post.at,posts:[]};
  return {...logs,[topic.key]:{...log,posts:[...log.posts,post]}};
}
export function editPost(logs:Logs,key:string,id:string,text:string):Logs{
  const log=logs[key];
  if(!log||!text.trim())return logs;
  return {...logs,[key]:{...log,posts:log.posts.map(p=>p.id===id&&p.text!==text.trim()?{...p,text:text.trim(),edited:true}:p)}};
}
export function removePost(logs:Logs,key:string,id:string):Logs{
  const log=logs[key];
  if(!log)return logs;
  const posts=log.posts.filter(p=>p.id!==id);
  if(posts.length||log.kind==='Thread')return {...logs,[key]:{...log,posts}};
  return removeThread(logs,key);
}
export function removeThread(logs:Logs,key:string):Logs{
  const next={...logs};
  delete next[key];
  return next;
}

/** Keep replies written minutes apart under one heading, the way a chat does. */
export function continues(previous:Post|undefined,post:Post){
  return !!previous&&previous.day===post.day&&post.at-previous.at<10*60_000;
}
/** Threads that belong to a note: read from it, started on it, or linking to it. */
export function about(t:Topic,note:PageSummary){
  if(t.note?.id===note.id)return true;
  const name=note.title.toLowerCase();
  return [t.title,...t.posts.map(p=>p.text)].some(s=>extractLinks(s,{}).includes(name));
}
export const topicPlanLine=(t:Topic)=>t.source?planLine(t.source):'- '+t.title+(t.note?' — [['+t.note.title+']]':'');

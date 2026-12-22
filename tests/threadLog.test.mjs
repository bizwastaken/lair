import test from 'node:test';
import assert from 'node:assert/strict';
import {about,addPost,buildTopics,continues,editPost,removePost,startThread,topicPlanLine} from '../src/lib/threadLog.ts';

const note={id:'N',title:'Note',updated:50};
const pages=new Map([['N',note]]);
const thread=(text,extra={})=>({key:'k:'+text,kind:'Task',text,note,detail:'Note',...extra});
const post=(id,at,text='Reply')=>({id,at,day:'1492-01-01',text});

test('A reply attaches to a thread read from a note and brings it to the top',()=>{
  const threads=[thread('A'),thread('B')];
  const before=buildTopics(threads,{},pages,true);
  assert.deepEqual(before.map(t=>t.title),['A','B']);
  const logs=addPost({},before[1],post('1',100));
  const after=buildTopics(threads,logs,pages,true);
  assert.deepEqual(after.map(t=>[t.title,t.posts.length]),[['B',1],['A',0]]);
});
test('Replies survive when the line leaves the note, but only once the notes are read',()=>{
  const [topic]=buildTopics([thread('A')],{},pages,true);
  const logs=addPost({},topic,post('1',100));
  assert.deepEqual(buildTopics([],logs,pages,false),[]);
  const [kept]=buildTopics([],logs,pages,true);
  assert.equal(kept.gone,true);
  assert.equal(kept.note,note);
  assert.equal(kept.posts.length,1);
  assert.equal(topicPlanLine(kept),'- A — [[Note]]');
});
test('A thread started here stays open without a note or any replies',()=>{
  const logs=startThread({},'  The locked door ','1',10);
  const [t]=buildTopics([],logs,pages,false);
  assert.deepEqual([t.title,t.own,t.gone,topicPlanLine(t)],['The locked door',true,false,'- The locked door']);
  const once=removePost(addPost(logs,t,post('1',20)),t.key,'1');
  assert.equal(buildTopics([],once,pages,true).length,1);
});
test('Editing marks a reply, and removing the last one leaves nothing behind',()=>{
  const [topic]=buildTopics([thread('A')],{},pages,true);
  const logs=addPost({},topic,post('1',100));
  assert.equal(editPost(logs,topic.key,'1','  '),logs);
  assert.equal(editPost(logs,topic.key,'1','Reply')[topic.key].posts[0].edited,undefined);
  assert.equal(editPost(logs,topic.key,'1','New')[topic.key].posts[0].edited,true);
  assert.equal(logs[topic.key].posts[0].text,'Reply');
  assert.deepEqual(removePost(logs,topic.key,'1'),{});
});
test('Events keep date order ahead of recent activity',()=>{
  const threads=[thread('Later',{kind:'Event',days:9}),thread('Soon',{kind:'Event',days:1})];
  const logs=addPost({},buildTopics(threads,{},pages,true)[1],post('1',999));
  assert.deepEqual(buildTopics(threads,logs,pages,true).map(t=>t.title),['Soon','Later']);
});
test('Replies close together share a heading, but not across in-world days',()=>{
  assert.equal(continues(undefined,post('1',0)),false);
  assert.equal(continues(post('1',0),post('2',60_000)),true);
  assert.equal(continues(post('1',0),post('2',11*60_000)),false);
  assert.equal(continues(post('1',0),{...post('2',60_000),day:'1492-01-02'}),false);
});
test('A thread belongs to the note it was started on, or one its replies link to',()=>{
  const other={id:'O',title:'Harbour',updated:1};
  const [t]=buildTopics([],startThread({},'The locked door','1',10,'N'),pages,true);
  assert.equal(t.note,note);
  assert.equal(topicPlanLine(t),'- The locked door — [[Note]]');
  assert.equal(about(t,note),true);
  assert.equal(about(t,other),false);
  assert.equal(about({...t,posts:[post('1',1,'Ask at [[Harbour|the docks]]')]},other),true);
  assert.equal(about({...t,posts:[post('1',1,'Ask at [[Harbour Inn]]')]},other),false);
});

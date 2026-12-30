import test from 'node:test';
import assert from 'node:assert/strict';
import {applySet,hideGroup,isHidden,layoutOf,missingTypes,nameFixed,PARTY,placeCategory,readLayout,removeGroup,SETS,setFor,sidebarGroups,stepCategory,stepGroup,wearsSet,withLook} from '../src/lib/categories.ts';
import {STARTER_TYPES} from '../src/lib/seed.ts';

const types=()=>structuredClone(STARTER_TYPES);
const own={id:'ships-1',name:'Ship',plural:'Ships',icon:'ship',color:'',subtypes:[],fields:[],body_template:'',sort:99};
const ids=groups=>groups.map(g=>g.cats.map(c=>c.id));
const all=groups=>ids(groups).flat().sort();
const set=id=>SETS.find(s=>s.id===id);
const wear=(id,t,raw)=>{const n=applySet(set(id),t,raw);return [t.map(x=>n.types.find(y=>y.id===x.id)??x),n.layout]};

test('a world with nothing saved keeps the sidebar it always had',()=>{
  const g=sidebarGroups(types(),undefined);
  assert.deepEqual(g.map(x=>x.name),['World Encyclopedia','Adventure Log']);
  assert.deepEqual(g[1].cats.map(c=>c.name).sort(),['Party','Session Notes','Threads']);
  const names=g[0].cats.map(c=>c.name);
  assert.ok(names.includes('Atlas')&&names.includes('Bestiary'));
  assert.equal(g[0].cats.find(c=>c.key==='location').icon,'globe');
  assert.ok(g.flatMap(x=>x.cats).every(c=>!isHidden(c,'campaign',0)));
});
test('a damaged layout is repaired and no category is lost or doubled',()=>{
  const want=all(sidebarGroups(types(),undefined));
  for(const raw of [null,7,'x',[],{groups:'no'},{groups:[null,{id:1},{id:'a',name:'',cats:['quest','quest','gone',3]},{id:'a',name:'twin',cats:[]},{id:'b',name:'B',cats:['quest']}],cats:{quest:null,item:{hidden:'yes',name:4}}}])
    assert.deepEqual(all(sidebarGroups(types(),raw)),want);
  assert.equal(readLayout({cats:{item:{hidden:'yes'}}}).cats.item.hidden,undefined);
});
test('a renamed type shows its own name instead of the fixed label',()=>{
  const t=types().map(x=>x.id==='location'?{...x,plural:'Star Map'}:x);
  assert.equal(sidebarGroups(t,undefined)[0].cats.find(c=>c.key==='location').name,'Star Map');
});
test('new types join a group, even when the usual groups are gone',()=>{
  assert.ok(sidebarGroups([...types(),own],undefined)[0].cats.some(c=>c.id==='ships-1'&&!c.builtIn));
  const g=sidebarGroups([...types(),own],{groups:[{id:'z',name:'Mine',cats:['item']}],cats:{}});
  assert.equal(g.length,1);
  assert.ok(g[0].cats.some(c=>c.id==='ships-1'));
});
test('an explicit choice wins over the kind of book',()=>{
  const lore=sidebarGroups(types(),undefined)[0].cats.find(c=>c.key==='lore');
  assert.equal(isHidden(lore,'oneshot',0),true);
  assert.equal(isHidden(lore,'oneshot',2),true);
  assert.equal(isHidden(lore,'adventure',2),false);
  assert.equal(isHidden({...lore,hidden:false},'oneshot',0),false);
  assert.equal(isHidden({...lore,hidden:true},'campaign',5),true);
});
test('stepping walks a category through every place and back',()=>{
  const start=layoutOf(sidebarGroups(types(),undefined),undefined);
  const first=start.groups[0].cats[0],total=start.groups.flatMap(g=>g.cats).length;
  let l=start;
  for(let i=0;i<total;i++)l=stepCategory(l,first,1);
  assert.equal(l.groups[1].cats.at(-1),first);
  assert.equal(stepCategory(l,first,1),l);
  for(let i=0;i<total;i++)l=stepCategory(l,first,-1);
  assert.deepEqual(l,start);
});
test('dragging and removing groups keep every category',()=>{
  let l=layoutOf(sidebarGroups(types(),undefined),undefined);
  const want=l.groups.flatMap(g=>g.cats).sort(),flat=x=>x.groups.flatMap(g=>g.cats).sort();
  l=placeCategory(l,'item','log','quest');
  assert.equal(l.groups[1].cats.indexOf('item')+1,l.groups[1].cats.indexOf('quest'));
  assert.equal(placeCategory(l,'item','nowhere'),l);
  assert.deepEqual(flat(l),want);
  l=stepGroup(l,'log',-1);
  assert.equal(l.groups[0].id,'log');
  l=removeGroup(l,'log');
  assert.equal(l.groups.length,1);
  assert.deepEqual(flat(l),want);
  assert.equal(removeGroup(l,'world'),l);
});
test('sets rename and hide built-in categories and leave the rest alone',()=>{
  const t=[...types(),own];
  const raw={groups:[{id:'world',name:'W',cats:[]},{id:'log',name:'L',cats:[]},{id:'fleet',name:'Fleet',cats:['ships-1']}],cats:{'ships-1':{hidden:true}}};
  const [after,layout]=wear('scifi',t,raw);
  const g=sidebarGroups(after,layout);
  assert.deepEqual(g.map(x=>x.name),['Database','Mission Log','Fleet']);
  assert.equal(g[2].cats[0].hidden,true);
  assert.equal(after.find(x=>x.id==='ships-1'),own);
  const by=k=>g.flatMap(x=>x.cats).find(c=>c.id===k);
  assert.deepEqual([by('character').name,by('character').one,by(PARTY).name,by(PARTY).one],['Contacts','Contact','Crew','Crew member']);
  assert.deepEqual(all(g),all(sidebarGroups(t,undefined)));
  const [back,plain]=wear('everything',after,layout);
  assert.deepEqual(back.map(x=>[x.id,x.name,x.plural,x.icon]),t.map(x=>[x.id,x.name,x.plural,x.icon]));
  assert.ok(wearsSet(set('everything'),back,plain,'campaign',()=>0));
  assert.ok(!wearsSet(set('scifi'),back,plain,'campaign',()=>0));
});
test('every kind of book already wears the set it starts with',()=>{
  for(const kind of ['campaign','adventure','oneshot'])assert.ok(wearsSet(set(setFor(kind)),types(),undefined,kind,()=>0),kind);
});
test('a type the tools find by name keeps that name',()=>{
  const t=types().map(x=>x.id==='creature'?{...x,id:'abc'}:x);
  const cat=sidebarGroups(t,undefined).flatMap(g=>g.cats).find(c=>c.id==='abc');
  assert.equal(nameFixed(cat),true);
  assert.equal(wear('scifi',t,undefined)[0].find(x=>x.id==='abc').name,'Creature');
});
test('a lost built-in type can be brought back',()=>{
  assert.deepEqual(missingTypes(types()),[]);
  assert.deepEqual(missingTypes(types().filter(t=>t.id!=='item')).map(t=>t.id),['item']);
  assert.equal(withLook(readLayout(undefined),'item',{hidden:true}).cats.item.hidden,true);
});
test('A one-shot leaves out the World Encyclopedia until its group is shown',()=>{
  const none=()=>0,cats=raw=>sidebarGroups(STARTER_TYPES,raw).map(g=>g.cats.filter(c=>!isHidden(c,'oneshot',3)).length);
  assert.equal(cats(undefined)[0],0);
  assert.ok(cats(undefined)[1]>0,'the Party and session notes stay');
  assert.ok(wearsSet(SETS.find(s=>s.id===setFor('oneshot')),STARTER_TYPES,undefined,'oneshot',none));
  const groups=sidebarGroups(STARTER_TYPES),shown=hideGroup(layoutOf(groups),groups[0],false);
  assert.equal(cats(shown)[0],groups[0].cats.length);
  assert.equal(cats(hideGroup(shown,groups[0],true))[0],0);
});

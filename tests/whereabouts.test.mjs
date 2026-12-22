import {test} from 'node:test';
import assert from 'node:assert/strict';
import {homePin,liveSpot,moveTo,nearest,partyOn} from '../src/lib/maps/whereabouts.ts';
import {emptyParty} from '../src/lib/party.ts';
import {gridRef,inkOn,mapGrid} from '../src/lib/maps/cartography.ts';

const pin=(id,x,y,extra={})=>({id,x,y,...extra});
const index=[
  {id:'world',name:'World',pins:[pin('w',.5,.5,{map:'region'}),pin('far',.1,.1)]},
  {id:'region',name:'Region',pins:[pin('mill',.4,.6,{pageId:'mill',map:'town'}),pin('keep',.7,.4,{pageId:'keep'})]},
  {id:'town',name:'Town map',pins:[pin('inn',.3,.3,{pageId:'inn',map:'cellar'}),pin('gate',.9,.9,{pageId:'gate'})]},
  {id:'cellar',name:'Cellar',pins:[]}
];
const pins=id=>index.find(m=>m.id===id).pins;
const kind=p=>({w:'Region',mill:'Village',inn:'Tavern'})[p.id]??'';
const mill={name:'Mill Village',note:'mill'},inn={name:'The Inn',note:'inn'};
const at=(id,desk)=>partyOn(id,pins(id),index,liveSpot(desk),p=>!!desk.location?.note&&p.pageId===desk.location.note);

test('moving about a settlement keeps the settlement and tracks the spot',()=>{
  const arrived=moveTo(emptyParty(),{id:'region',name:'Region'},{x:.4,y:.6,pin:'mill',entry:mill});
  assert.deepEqual(arrived.location,mill);
  assert.equal(arrived.spot.name,undefined);
  assert.equal(at('region',arrived).pin.id,'mill');
  assert.equal(at('town',arrived),undefined);
  const inside=moveTo(arrived,{id:'town',name:'Town map'},{x:.3,y:.3,pin:'inn',entry:inn},mill);
  assert.deepEqual(inside.location,mill);
  assert.equal(inside.spot.name,'The Inn');
  assert.equal(at('town',inside).pin.id,'inn');
  assert.equal(at('town',inside).exact,true);
  assert.deepEqual([at('region',inside).pin.id,at('region',inside).exact],['mill',false]);
  assert.equal(at('world',inside).pin.id,'w');
  const street=moveTo(inside,{id:'town',name:'Town map'},{x:.5,y:.5,near:'The Inn'},mill);
  assert.deepEqual([street.location.name,street.spot.name,at('town',street).pin],['Mill Village','Near The Inn',undefined]);
  assert.equal(street.inventory,arrived.inventory);
});
test('a spot on the open road has no note and names the nearest place',()=>{
  const road=moveTo({...emptyParty(),location:mill},{id:'region',name:'Region'},{x:.5,y:.5,near:'High Keep'});
  assert.deepEqual(road.location,{name:'Near High Keep'});
  assert.deepEqual([at('region',road).x,at('region',road).pin],[.5,undefined]);
  assert.equal(moveTo(emptyParty(),{id:'region',name:'Region'},{x:.5,y:.5}).location.name,'Region');
});
test('a new location on the Party page retires the old spot, and a moved or lost pin is followed',()=>{
  const inside=moveTo(emptyParty(),{id:'town',name:'Town map'},{x:.3,y:.3,pin:'inn',entry:inn},mill);
  const changed={...inside,location:{name:'High Keep',note:'keep'}};
  assert.equal(liveSpot(changed),undefined);
  assert.equal(at('region',changed).pin.id,'keep');
  assert.equal(liveSpot({...inside,location:undefined}),undefined);
  assert.equal(liveSpot(undefined),undefined);
  assert.equal(liveSpot({...inside,location:{...mill,name:'Renamed'}}),inside.spot);
  const gone=partyOn('town',[pin('gate',.9,.9)],index,inside.spot,()=>false);
  assert.deepEqual([gone.x,gone.y,gone.pin],[.3,.3,undefined]);
});
test('the settlement is found above rooms and below regions',()=>{
  assert.equal(homePin('town',['world','region'],index,kind).id,'mill');
  assert.equal(homePin('cellar',['world','region','town'],index,kind).id,'mill');
  assert.equal(homePin('region',['world'],index,kind),undefined);
  assert.equal(homePin('world',[],index,kind),undefined);
  assert.equal(nearest({x:.45,y:.6},pins('region'),1).id,'mill');
  assert.equal(nearest({x:0,y:0},[],1),undefined);
});
test('loops of maps end',()=>{
  const loop=[{id:'a',name:'',pins:[pin('p',0,0,{map:'b'})]},{id:'b',name:'',pins:[pin('q',0,0,{map:'a'})]}];
  assert.equal(partyOn('a',loop[0].pins,loop,{map:'elsewhere',x:0,y:0,of:'x'},()=>false),undefined);
});
test('map squares and pin lettering',()=>{
  const grid=mapGrid(1000,650);
  assert.deepEqual(grid,{cols:10,rows:7});
  assert.deepEqual([gridRef({x:0,y:0},grid),gridRef({x:1,y:1},grid),gridRef({x:.45,y:.5},grid)],['A1','J7','E4']);
  assert.deepEqual([inkOn('#f3e2a0'),inkOn('#335d89'),inkOn('var(--accent)')],['dark','light','light']);
});

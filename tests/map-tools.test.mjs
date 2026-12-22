import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chosen,gather,gridTile,mapLook,original} from '../src/lib/maps/cartography.ts';
import {campaignStyle} from '../src/lib/styleSettings.ts';
import {camps,dayReach} from '../src/lib/maps/routes.ts';
import {homeMap} from '../src/lib/maps/atlas.ts';
import {forPlayers} from '../src/lib/maps/playerMap.ts';

const oldDefault={finish:'vellum',marker:'seal',markerSize:32,names:'smart',lettering:'plate',textSize:14,routeInk:'',line:'dashed',tint:20,wash:'none',frame:true,compass:true,previews:true};

test('a campaign that never chose a map look gets the new one, and real choices stay',()=>{
  assert.deepEqual(campaignStyle({styleV1:{cartography:oldDefault}}).cartography,original);
  const picked=campaignStyle({styleV1:{cartography:{...oldDefault,finish:'woodland',tint:40}}}).cartography;
  assert.equal(picked.finish,'woodland');
  assert.equal(picked.tint,40);
  // Vellum chosen since the change is a choice.
  assert.equal(campaignStyle({styleV1:{cartography:{...original,finish:'vellum',frame:true}}}).cartography.finish,'vellum');
});
test('a map keeps its own lettering from before',()=>{
  const map={finish:'vellum',frame:false,lettering:'ink',marker:'seal',markerSize:32};
  const look=mapLook(original,map);
  assert.deepEqual([look.finish,look.marker,look.lettering],['clear','drop','ink']);
  // The border round the map is gone, also where it was switched on.
  assert.equal('frame' in mapLook(original,{frame:true}),false);
  assert.equal(mapLook(original,{finish:'vellum',v:2}).finish,'vellum');
  assert.deepEqual(chosen(undefined),{});
});
test('crowded places stand behind the most important one, and prominent places never hide',()=>{
  const at=(id,x,priority=0)=>({id,x,y:0,priority});
  assert.deepEqual([...gather([at('a',0),at('b',5,1),at('c',9),at('d',90)],20)],[['b',['a','c']]]);
  assert.equal(gather([at('a',0,2),at('b',1,2)],20).size,0);
});
test('each day on the road ends a day further along, and difficult ground halves it',()=>{
  const scale={perWidth:100,unit:'mi'};
  const line=[{x:0,y:0},{x:1,y:0}];
  assert.ok(Math.abs(dayReach(scale)-.24)<1e-9);
  assert.equal(camps(line,1,scale).length,4);
  assert.equal(camps([line[0],{...line[1],rough:true}],1,scale).length,8);
  assert.equal(camps([{x:0,y:0},{x:.48,y:0}],1,scale).length,1);
  assert.deepEqual(camps(line,1),[]);
  assert.deepEqual(camps([{x:.2,y:.2},{x:.2,y:.2}],1,scale),[]);
  // Stops sit on the drawn line whatever the picture's shape.
  assert.ok(camps([{x:0,y:0},{x:1,y:1}],.5,scale).every(c=>Math.abs(c.x-c.y)<1e-9));
});
test('Cartography opens on the chosen map, else the only one that is not inside another',()=>{
  const maps=[{id:'w'},{id:'t'}],index=[{id:'w',name:'',pins:[{id:'p',x:0,y:0,map:'t'}]}];
  assert.equal(homeMap(maps,index),'w');
  assert.equal(homeMap(maps,index,'t'),'t');
  assert.equal(homeMap(maps,index,'gone'),'w');
  assert.equal(homeMap(maps,[]),undefined);
  assert.equal(homeMap([{id:'w',category:'World'},{id:'t'}],[]),'w');
  assert.equal(homeMap([],[]),undefined);
});
test('players never get DM-only, hidden or switched-off things',()=>{
  const p=(id,more)=>({id,x:0,y:0,...more});
  const seen=forPlayers({pins:[p('a'),p('b',{secret:true}),p('c',{layer:'Cults'})],hiddenLayers:['Cults'],
    routes:[p('r'),p('s',{secret:true}),p('h',{hidden:true})],territories:[p('t'),p('u',{secret:true})]});
  assert.deepEqual([seen.pins,seen.routes,seen.territories].map(l=>l.map(v=>v.id).join()),['a','r','t']);
  assert.deepEqual(forPlayers({pins:[],territories:[p('t')],hideBorders:true}).territories,[]);
});
test('grid tiles repeat without gaps',()=>{
  assert.deepEqual([gridTile('square',10).w,gridTile('square',10).h],[10,10]);
  const hex=gridTile('hex',10);
  assert.equal(hex.w,10);
  assert.ok(Math.abs(hex.h-30/Math.sqrt(3))<.01);
});

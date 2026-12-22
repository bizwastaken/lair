import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dayOn,daysLeft,effort,journeyNotes,landAt,reversed,seasonOf,setOut,spotOn,walked} from '../src/lib/maps/journey.ts';
import {camps} from '../src/lib/maps/routes.ts';
import {dab,explored} from '../src/lib/maps/mist.ts';
import {pinScale} from '../src/lib/maps/cartography.ts';
import {forPlayers} from '../src/lib/maps/playerMap.ts';
import {catalogFor} from '../src/lib/tools/tableLibrary.ts';
import {parseTables} from '../src/lib/tools/rollTables.ts';
import {roll} from '../src/lib/tools/dice.ts';
import {climates,encounterChoices,rollEncounter,rollFind,rollWeather} from '../src/lib/maps/encounters.ts';

const scale={perWidth:240,unit:'mi'}; // a normal day is 24 miles, a tenth of the map
const close=(a,b,by=1e-6)=>assert.ok(Math.abs(a-b)<by,a+' is not '+b);
const trip=points=>({name:'To the coast',points,gone:0,days:[]});

test('days add up to the whole way, whatever the speed',()=>{
  for(const speed of ['slow','normal','fast']){
    const j=trip([{x:.1,y:.5},{x:.35,y:.5,pin:'inn'},{x:.6,y:.5,pin:'port'}]);
    const expected=daysLeft(j,1,scale,speed);let days=0,passed=[];
    for(let next;(next=dayOn(j,1,scale,speed))&&days<50;days++){assert.ok(next.to>j.gone);j.gone=next.to;passed.push(...next.passed);if(next.arrived)close(next.x,.6)}
    assert.equal(days,expected);assert.deepEqual(passed,['inn']);
    assert.equal(dayOn(j,1,scale,speed),undefined);assert.equal(daysLeft(j,1,scale,speed),0);
  }
  close(dayOn(trip([{x:0,y:0},{x:1,y:0}]),1,scale,'normal').x,.1);
  assert.equal(dayOn(trip([{x:0,y:0},{x:1,y:0}]),1,undefined,'normal'),undefined);
});
test('rough ground takes twice as long, also on the way back',()=>{
  const there=[{x:0,y:0},{x:.2,y:0},{x:.4,y:0,rough:true}],back=reversed(there);
  close(effort(trip(there),1),.6);close(effort(trip(back),1),.6);
  close(spotOn(trip(there),1,.4).x,.3);close(spotOn(trip(back),1,.2).x,.3);
  assert.deepEqual(reversed(back),there);
});
test('setting out starts from the party',()=>{
  const way=[{x:.1,y:.1,pin:'a'},{x:.9,y:.9,pin:'b'}];
  assert.deepEqual(setOut(way,undefined,1),way);
  assert.deepEqual(setOut(way,{x:.1,y:.1,pin:'a'},1),way);
  assert.deepEqual(setOut(way,{x:.9,y:.9},1).map(p=>p.pin),['b','a']);
  assert.deepEqual(setOut(way,{x:.2,y:.1},1).map(p=>p.x),[.2,.1,.9]);
  const steps=walked(trip(way),1,.1,.4);
  close(steps[0].x,spotOn(trip(way),1,.1).x);close(steps.at(-1).x,spotOn(trip(way),1,.4).x);
});
test('the smallest territory under a spot decides',()=>{
  const box=(id,a,b)=>({id,name:id,color:'',points:[{x:a,y:a},{x:b,y:a},{x:b,y:b},{x:a,y:b}]});
  const lands=[box('kingdom',0,1),box('wood',.4,.6)];
  assert.equal(landAt(lands,{x:.5,y:.5}).id,'wood');assert.equal(landAt(lands,{x:.2,y:.5}).id,'kingdom');assert.equal(landAt(lands,{x:1.2,y:.5}),undefined);
});
test('seasons',()=>{
  assert.deepEqual([0,2,5,8,11].map(m=>seasonOf(m)),['Winter','Spring','Summer','Autumn','Winter']);
  assert.equal(seasonOf(2,4),'Summer');
});
test('mist lifts where the party goes and can be put back',()=>{
  let dabs=dab([],{x:.5,y:.5,r:.1},.5);
  const mist=()=>({on:true,dabs});
  assert.ok(explored(mist(),{x:.55,y:.5},.5));assert.ok(!explored(mist(),{x:.7,y:.5},.5));
  assert.equal(dab(dabs,{x:.5,y:.5,r:.1},.5),dabs);
  dabs=dab(dabs,{x:.5,y:.5,r:.05},.5,true);
  assert.ok(!explored(mist(),{x:.5,y:.5},.5));assert.ok(explored(mist(),{x:.57,y:.5},.5));
  dabs=dab(dabs,{x:.5,y:.5,r:.3},.5);
  assert.equal(dabs.length,1);assert.ok(explored({on:false,dabs:[]},{x:0,y:0},1));
});
test('markers never outgrow the map',()=>{
  assert.equal(pinScale(2000),1);assert.ok(pinScale(900)<.7);assert.ok(pinScale(300)<.3);assert.ok(pinScale(50)>.2);
  for(let w=100;w<2000;w+=50)assert.ok(pinScale(w+50)>=pinScale(w));
});
test('players get rumours without what is secret',()=>{
  const seen=forPlayers({pins:[{id:'a',rumour:true},{id:'b',secret:true,rumour:true}],trail:[{x:0,y:0}],hideTrail:true,mist:{on:false,dabs:[]}});
  assert.deepEqual(seen.pins.map(p=>p.id),['a']);assert.deepEqual(seen.trail,[]);assert.equal(seen.mist,undefined);
});
test('every land, climate and find rolls from the tables that ship with the app',async()=>{
  const catalog=catalogFor([],{'My tables/Swamp trouble':'- A witch light\n'});
  const read=async s=>parseTables(s.body);
  const {lands,own}=encounterChoices(catalog);
  assert.ok(lands.includes('Road')&&lands.includes('Wilds'));assert.deepEqual(own.map(t=>t.name),['Swamp trouble']);
  for(const land of [...lands,undefined,'gone'])for(let i=0;i<15;i++){const text=await rollEncounter(land,catalog,read,roll);assert.ok(text&&!/table:|undefined/.test(text),text)}
  assert.equal(await rollEncounter(own[0].key,catalog,read,roll),'A witch light');
  for(const c of [...climates(catalog),'Nowhere'])assert.ok(await rollWeather(c,catalog,read,roll));
  for(const land of ['Road','Coast',undefined])for(let i=0;i<20;i++){const f=await rollFind(land,catalog,read,roll);assert.ok(f.name&&f.text&&!/table:|Name:/.test(f.name+f.text),JSON.stringify(f))}
});
test('the log reads as notes',()=>{
  const j={...trip([]),days:[{day:1,date:'1492-01-02',from:0,x:0,y:0,weather:'Sleet',passed:['inn'],road:{roll:19,need:18,text:'Wolves'},night:{roll:3,need:18}}]};
  assert.equal(journeyNotes(j,d=>d,()=>'The Inn'),'## To the coast\n\n### Day 1, 1492-01-02\n- Weather: Sleet\n- Passed The Inn\n- On the road: Wolves (d20: 19)\n- At night: nothing happens (d20: 3)\n');
});
test('camps on a straight road are evenly spaced',()=>{
  const at=camps([{x:0,y:0},{x:1,y:0}],1,scale).map(c=>c.x);
  at.forEach((x,i)=>close(x,(i+1)/10));assert.equal(at.length,9);
});

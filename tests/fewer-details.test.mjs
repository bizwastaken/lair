import test from 'node:test';
import assert from 'node:assert/strict';
import { allFields, saysNothing } from '../src/lib/props/fields.ts';
import { fewerDetails, retired } from '../src/lib/props/retired.ts';
import { BUILTIN_TEMPLATES } from '../src/lib/templates.ts';
import { STARTER_TYPES, cardTypeIds } from '../src/lib/seed.ts';

const status={key:'status',label:'Status',kind:'select',options:['Unvisited','Visited','Destroyed']};
const current={key:'current',label:'Current',kind:'text'};
const place=STARTER_TYPES.find(t=>t.id==='location');
const keys=(props,type=place)=>allFields({props,subtype:'River'},type).map(f=>f.key);

test('an empty retired detail is hidden, a filled or hand-added one stays',()=>{
  assert.deepEqual(keys({_fields:[current],current:''}),['region','faction']);
  assert.ok(keys({_fields:[current],current:'Swift'}).includes('current'));
  assert.ok(keys({_fields:[{...current,own:true}],current:''}).includes('current'));
  assert.ok(!BUILTIN_TEMPLATES.some(t=>t.fields?.some(retired)));
});

test('an older campaign loses the place status once, but not its saved values or changed choices',()=>{
  const older=[{...place,id:'loc7',fields:[...place.fields,status]}];
  const [saved]=fewerDetails(older,cardTypeIds(older));
  assert.deepEqual(saved.fields.map(f=>f.key),['region','faction']);
  assert.ok(keys({status:'Destroyed'},saved).includes('status'));
  const changed=[{...place,fields:[{...status,options:['Safe','Burned']}]}];
  assert.deepEqual(fewerDetails(changed,cardTypeIds(changed)),[]);
  assert.deepEqual(fewerDetails(STARTER_TYPES,cardTypeIds(STARTER_TYPES)),[]);
});

test('Languages and Kind are left out only when they say nothing new',()=>{
  const says=(key,value,subtype,kind)=>!saysNothing({key},{props:{[key]:value},subtype},kind);
  assert.ok(!says('languages',['[[Common]]'],'NPC','character'));
  assert.ok(says('languages',['[[Common]]','Torum'],'NPC','character'));
  assert.ok(says('languages',['Understands Common'],'NPC','character'));
  assert.ok(!says('category','Ruin','Ruins','location'));
  assert.ok(says('category','Museum','Landmark','location'));
  assert.ok(says('category','Cult','Cult','faction'));
});

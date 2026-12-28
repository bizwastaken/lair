import test from 'node:test';
import assert from 'node:assert/strict';
import {spellGroups,spellMentions} from '../src/lib/tools/creatureSpells.ts';
import {normal} from '../src/lib/tools/ruleSearch.ts';

const index=new Map(['Fly','Light','Invisibility','Greater Invisibility','Augury','Find Familiar',"Heroes' Feast",'Blindness/Deafness'].map(name=>[normal(name),{name}]));
const links=(s,casting)=>spellMentions(s,index,casting).map(m=>s.slice(m.start,m.end));

test('spell references in creature features, lists and ordinary prose',()=>{
  assert.deepEqual(links('The creature can fly and sheds light.',false),[]);
  assert.deepEqual(links('It casts Greater Invisibility, then casts Fly.',false),['Greater Invisibility','Fly']);
  assert.deepEqual(links('The hag casts one of these spells: Augury, Find Familiar, Heroes’ Feast or Blindness/Deafness.',true),['Augury','Find Familiar','Heroes’ Feast','Blindness/Deafness']);
  assert.deepEqual(links('Invisibility (self only)',true),['Invisibility']);
});

test('hidden lists stay in the feature and spell slots stay with their level',()=>{
  assert.deepEqual(spellGroups({hidden:['daily'],daily:{1:['Augury']},will:[{entry:'Light'}],spells:{3:{slots:2,spells:['Fly']}}}),
    [{label:'At will',names:['Light']},{label:'Level 3 (2 slots)',names:['Fly']}]);
});

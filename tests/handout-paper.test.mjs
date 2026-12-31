import test from 'node:test';
import assert from 'node:assert/strict';
import {readSheet,writeSheet,shareable} from '../src/lib/tools/handoutPaper.ts';

test('editing a handout preserves its subtitle, signature and private notes',()=>{
  const source='> [!quote] Menu\n> *At the harbour*\n> \n> Soup | 5 cp\n> \n> *Innkeeper*\n\n> [!secret] Hidden\n> The basement';
  const {sheet,tail}=readSheet(source,{style:'Menu'});
  assert.equal(sheet.text,'Soup | 5 cp');
  assert.equal(shareable(sheet),true);
  const next=readSheet(writeSheet({...sheet,style:'Scroll'},tail),{style:'Scroll'});
  assert.equal(next.sheet.subtitle,'At the harbour');
  assert.equal(next.sheet.signed,'Innkeeper');
  assert.equal(next.tail,'\n\n> [!secret] Hidden\n> The basement');
});

test('private sheets and embedded GM notes cannot be shared',()=>{
  const {sheet}=readSheet('> [!secret]- Cheat sheet\n> Notes',{});
  assert.equal(shareable(sheet),false);
  assert.equal(shareable({...sheet,private:false,text:'> [!secret] Notes'}),false);
});

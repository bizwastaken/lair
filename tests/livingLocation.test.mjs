import test from 'node:test';
import assert from 'node:assert/strict';
import {localDirectory,rumours} from '../src/lib/livingLocation.ts';
import {STANDARD_CALENDAR} from '../src/lib/calendar.ts';

const town={id:'town',type_id:'location',subtype:'Settlement',title:'Town',body:'',props:{faction:'[[Council]]'}};
const note=(id,type_id,subtype='',extra={})=>({id,type_id,subtype,title:id,summary:'',...extra});
const local=(pages,facts,links=[],maps=[],shops=[])=>localDirectory({page:town,maps},links,[town,...pages],new Map(),facts,shops,STANDARD_CALENDAR,{year:1492,month:0,day:5});
test('people follow their current location, even inside buildings, and ignore mere mentions',()=>{
  const pages=['Ada','Bo','Jo','Moved','Mention','Missing'].map(id=>note(id,'character','NPC'));
  const links=pages.slice(3,5).map(page=>({page,group:page.id==='Moved'?'Residents':'Mentioned in'}));
  pages.push(note('Inn','location','Tavern',{parent_id:'town'}));
  const dir=local(pages,[['Ada','location','[[Inn]]'],['Bo','location','Town'],['Jo','location','Town'],['Jo','status','Dead'],['Missing','location','Town'],['Missing','status','Missing'],['Moved','location','Elsewhere']],links);
  assert.deepEqual(dir.get('People').map(p=>p.title),['Ada','Bo']);
  assert.match(dir.get('People')[0].detail,/Inn/);
});
test('settlements collect shops in districts, recorded faction influence and open quests',()=>{
  const pages=[note('Council','faction'),note('Market','location','District',{parent_id:'town'}),note('Bakery','location','Shop',{parent_id:'Market'}),
    ...['new','past','on hold'].map(id=>note(id,'quest','Side',{parent_id:'town'}))];
  const dir=local(pages,[['Council','influence','Strong'],['past','status','Done'],['on hold','status','On hold']],[],[],[{id:'store',page:'Bakery',keeper:'Alex'}]);
  assert.equal(dir.get('Shops')[0].shop,'store');
  assert.equal(dir.get('Factions')[0].detail,'Governs · Strong');
  assert.deepEqual(dir.get('Threads').map(q=>q.note),['new']);
});
test('recent events use in-world dates and a map linked directly and by pin appears once',()=>{
  const pages=['1491-10-02','1492-01-03','1492-03-01',''].map(date=>note(date,'event','',{date,parent_id:'town'}));
  const dir=local(pages,[],[],[{id:'m',name:'World'},{id:'m',name:'World',pin:'p'}]);
  assert.deepEqual(dir.get('Events').map(e=>e.title),['1492-01-03','1491-10-02']);
  assert.deepEqual(dir.get('Maps').map(m=>m.pin),['p']);
});
test('rumours keep source offsets, omit completed lines, prompts and quoted secrets',()=>{
  const body='## Rumours\n%%? A prompt %%\n- [ ] At [[Port|the harbour]]\n- [x] Done\n- ~~Resolved~~\n> [!secret]\n> Hidden\n## Next\n- More';
  assert.deepEqual(rumours(body),[{title:'At the harbour',offset:body.indexOf('- [ ]')}]);
});

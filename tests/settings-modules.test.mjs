import test from 'node:test';
import assert from 'node:assert/strict';
import {prefDefaults,readPrefs} from '../src/lib/prefs.ts';
import {comboLabel,comboOf,comboProblem,withCustom} from '../src/lib/hotkeys.ts';
import {CORE_MODULES,readOff,switched} from '../src/lib/modules/core.ts';
import {readManifest,validOption} from '../src/lib/modules/manifest.ts';
import {readBlocks} from '../src/lib/modules/blocks.ts';
import {contrast,inks,PALETTES,trim,colours} from '../src/lib/palettes.ts';
import {defaults} from '../src/lib/styleSettings.ts';

test('Options fall back to how Gamemaster worked before them',()=>{
  assert.deepEqual(readPrefs({}),prefDefaults);
  const p=readPrefs({prefsV1:{spellcheck:'yes',autoPair:true,statText:9999,restChance:NaN,startView:'elsewhere',timelineView:'years',extra:1,lineNumbers:true,hotkeys:{a:'Alt+KeyA',b:4}}});
  assert.deepEqual(p,{...prefDefaults,autoPair:true,statText:150,timelineView:'years',hotkeys:{a:'Alt+KeyA'}});
  assert.deepEqual(prefDefaults.hotkeys,{});
});

test('Hotkeys use physical keys, refuse clashes and can be cleared',()=>{
  const press=(code,mods={})=>comboOf({code,altKey:false,ctrlKey:false,metaKey:false,shiftKey:false,...mods});
  assert.equal(press('KeyI',{altKey:true}),'Alt+KeyI');
  assert.equal(press('KeyK',{metaKey:true}),press('KeyK',{ctrlKey:true}));
  assert.equal(press('AltLeft',{altKey:true}),'');
  const keys=[{id:'a',label:'Dice',group:'',combo:'Alt+KeyD'},{id:'b',label:'Shops',group:'',combo:'Alt+KeyH'}];
  assert.match(comboProblem('Alt+KeyH','a',keys),/Shops/);
  assert.equal(comboProblem('Alt+KeyD','a',keys),'');
  assert.match(comboProblem('Mod+KeyS','a',keys),/Save/);
  assert.match(comboProblem('KeyD','a',keys),/Ctrl/);
  assert.match(comboProblem('Shift+KeyD','a',keys),/Ctrl/);
  assert.deepEqual(withCustom(keys,{a:'',gone:'Alt+KeyQ'}).map(k=>k.combo),['','Alt+KeyH']);
  assert.equal(comboLabel('Mod+Shift+KeyK'),'Ctrl + Shift + K');
  assert.equal(comboLabel('Alt+ArrowLeft',true),'⌥ + ←');
});

test('Core modules cover each tool and screen once',()=>{
  for(const field of ['id','tools','views']){
    const all=CORE_MODULES.flatMap(m=>m[field]??[]);
    assert.equal(new Set(all).size,all.length,field);
  }
  assert.deepEqual(readOff(['shops','unknown','dice',7]),['dice','wayfarer','shops']);
  assert.deepEqual(readOff('shops'),['wayfarer']);
});

test('Core parts stay on, even in a campaign that had switched one off',()=>{
  assert.deepEqual(CORE_MODULES.filter(m=>m.core).map(m=>m.id),['statblocks','templates','tables']);
  assert.deepEqual(readOff(['templates','tables','statblocks','shops']),['wayfarer','shops']);
  for(const kind of ['campaign','adventure','oneshot'])assert.ok(!readOff(undefined,kind).some(id=>CORE_MODULES.find(m=>m.id===id).core),kind);
});

test('Wayfarer is off in every campaign until it is switched on, and other switches leave it alone',()=>{
  for(const kind of ['campaign','adventure','oneshot'])assert.ok(readOff(undefined,kind).includes('wayfarer'),kind);
  // A campaign from before it was a module has a list without it.
  assert.deepEqual(readOff(['shops'],'campaign'),['wayfarer','shops']);
  assert.deepEqual(readOff(['shops'],'campaign',['wayfarer','unknown']),['shops']);
  assert.deepEqual(readOff([],'campaign','wayfarer'),['wayfarer']);
  assert.deepEqual(switched('wayfarer',true,['shops','wayfarer'],undefined),{key:'modulesOn',value:['wayfarer']});
  assert.deepEqual(switched('wayfarer',true,[],['wayfarer']),{key:'modulesOn',value:['wayfarer']});
  assert.deepEqual(switched('wayfarer',false,[],['wayfarer']),{key:'modulesOn',value:[]});
  assert.deepEqual(switched('dice',false,['shops','wayfarer'],[]),{key:'modulesOff',value:['shops','dice']});
  assert.deepEqual(switched('shops',true,['shops','wayfarer'],[]),{key:'modulesOff',value:[]});
});

test('A module.json is checked before anything runs',()=>{
  const good={id:'my-module',name:'Mine',api:1,permissions:['notes:read','notes:read'],settings:[{key:'n',label:'N',type:'number',default:'x'},{key:'s',label:'S',type:'select',options:['a','b'],default:'b'}]};
  const m=readManifest('\uFEFF'+JSON.stringify(good));
  assert.deepEqual(m.permissions,['notes:read']);
  assert.equal(m.opens,'beside');
  assert.equal(readManifest(JSON.stringify({...good,opens:'page'})).opens,'page');
  assert.throws(()=>readManifest(JSON.stringify({...good,opens:'window'})),/opens/);
  assert.deepEqual(m.settings.map(s=>s.default),[0,'b']);
  assert.equal(validOption(m.settings[1],'c'),'b');
  for(const bad of [{id:'../x'},{id:'My'},{name:''},{api:2},{api:'1'},{permissions:['files']},{permissions:['constructor']},
    {settings:[{key:'__proto__',label:'x',type:'text'}]},{settings:[{key:'a',label:'x',type:'select'}]}])
    assert.throws(()=>readManifest(JSON.stringify({...good,...bad})),JSON.stringify(bad));
  assert.throws(()=>readManifest('[]'));
  assert.throws(()=>readManifest('{'),/valid JSON/);
});

test('Panels draw known blocks and drop the rest',()=>{
  const blocks=readBlocks([{type:'html',text:'<b>'},null,{type:'text',text:5},{type:'button',label:'No action'},
    {type:'row',blocks:[{type:'row',blocks:[{type:'row',blocks:[{type:'text',text:'deep'}]}]}]},{type:'list',items:['a',{text:'b',note:'id'}]}]);
  assert.deepEqual(blocks.map(b=>b.type),['text','row','list']);
  assert.equal(blocks[0].text,'5');
  assert.deepEqual(blocks[1].blocks[0].blocks,[]);
  assert.deepEqual(readBlocks('x'),[]);
});

test('Trim follows the chosen colours and stays readable',()=>{
  assert.equal(trim(defaults).brass,'#e8b46e');
  const looks=[...Object.keys(inks).map(ink=>({ink})),...Object.keys(PALETTES).flatMap(palette=>['dark','light'].map(theme=>({palette,theme})))];
  for(const look of looks)for(const accent of ['','#ffff00','#000000','#2255ff']){
    const style={...defaults,...look,accent},{binding,brass,art}=trim(style),name=JSON.stringify([look,accent]);
    assert.ok(contrast('#fff6e4',binding)>=7,name+binding);
    assert.ok(contrast(art,binding)>=4.5,name+art);
    if(style.theme==='dark')assert.equal(brass,colours(style).accent);
    if(accent||look.ink&&look.ink!=='manuscript'||look.theme)assert.notEqual(brass,'#e8b46e',name);
  }
});

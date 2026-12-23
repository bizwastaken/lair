import test from 'node:test';
import assert from 'node:assert/strict';
import {DESK_WIDGETS,PEOPLES,STARTS,changeWidget,columnsFor,defaultDesk,kindOf,newPlaced,partyRows,putWidget,readDesk,removeWidget,spanOf,stepWidget} from '../src/lib/deskLayout.ts';
import {CORE_MODULES} from '../src/lib/modules/core.ts';
import stock from '../src/lib/tools/stockTables.json' with {type:'json'};
const ids=d=>d.map(p=>p.id);
/** Fill the grid the way the browser does (row dense) and count the empty cells above the last row. */
function holes(desk,width,members=4){
  const cols=columnsFor(width),grid=[];
  const free=(r,c,h,w)=>{for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++)if(grid[y]?.[x])return false;return true};
  for(const p of desk){
    const [w,h]=spanOf(p,width,members);
    place:for(let r=0;;r++)for(let c=0;c+w<=cols;c++)if(free(r,c,h,w)){
      for(let y=r;y<r+h;y++){grid[y]??=Array(cols).fill(false);for(let x=c;x<c+w;x++)grid[y][x]=true}
      break place;
    }
  }
  return grid.flat().filter(x=>!x).length;
}

test('A new book opens with the first starting layout',()=>{
  assert.deepEqual(readDesk(undefined,'campaign'),defaultDesk('campaign'));
  assert.deepEqual(readDesk('x','oneshot'),defaultDesk('oneshot'));
  assert.deepEqual(ids(defaultDesk('campaign')),['party','session','threads','calendar']);
  for(const w of DESK_WIDGETS){
    assert.ok(w.sizes[w.size],w.id);
    if(w.module)assert.ok(CORE_MODULES.some(m=>m.id===w.module),w.id);
  }
});
test('Starting layouts fill the page, and saving one changes nothing',()=>{
  for(const start of STARTS)for(const kind of ['campaign','adventure','oneshot']){
    const desk=start.desk(kind);
    assert.deepEqual(readDesk(JSON.parse(JSON.stringify(desk)),kind),desk,start.name+' '+kind);
    assert.equal(holes(desk,1200),0,start.name+' '+kind);
  }
});
test('Most widgets have one size',()=>{
  assert.ok(DESK_WIDGETS.filter(w=>Object.keys(w.sizes).length===1).length>DESK_WIDGETS.length/2);
  const d=readDesk([{id:'dice',size:'L'},{id:'threads',size:'S'},{id:'rules'}],'campaign');
  assert.deepEqual(d,[{id:'dice',size:'M'},{id:'threads',size:'S'},{id:'rules',size:'M'}]);
});
test('A saved layout drops unknown and repeated widgets, and keeps added modules',()=>{
  const d=readDesk([{id:'party',size:'S'},{id:'party'},{id:'gone'},null,4,{id:'module:loot-splitter'},{id:'story'},{id:'timer'},{id:'timer:1',name:'Break',secs:-4,extra:1},{id:'dice:1'}],'campaign');
  assert.deepEqual(d,[{id:'party',size:'S'},{id:'module:loot-splitter',size:'S'},{id:'timer:1',size:'M',name:'Break'}]);
  assert.deepEqual(readDesk([],'campaign'),[]);
});
test('A Dashboard arranged in the old four places keeps all its widgets',()=>{
  const old={top:[{id:'party',w:3}],left:[{id:'session'},{id:'today'}],middle:[{id:'threads'},{id:'dice',w:2}],right:[{id:'timer'},{id:'calendar'},{id:'module:x'},{id:'gone'}]};
  const d=readDesk(undefined,'campaign',old);
  assert.deepEqual(d.map(p=>p.id+' '+p.size),['party S','threads M','dice M','session M','calendar L','timer:1 M','module:x S']);
  assert.deepEqual(readDesk([],'campaign',old),[]);
  assert.deepEqual(readDesk(undefined,'campaign',{}),[]);
});
test('Widgets move, change and come off without losing any other',()=>{
  let d=putWidget(defaultDesk('campaign'),newPlaced('ideas',[]));
  const n=d.length;
  d=putWidget(d,d.find(p=>p.id==='ideas'),'session');
  assert.deepEqual(ids(d).slice(0,3),['party','ideas','session']);
  d=putWidget(d,newPlaced('timer',d));d=putWidget(d,newPlaced('timer',d),'party');
  assert.equal(d[0].id,'timer:2');assert.equal(d.at(-1).id,'timer:1');assert.equal(kindOf(d[0].id),'timer');
  d=changeWidget(d,'timer:2',{name:'Break',id:'x'});assert.equal(d[0].name,'Break');assert.equal(d[0].id,'timer:2');
  d=putWidget(d,{id:'timer:2',size:'M'},'threads');assert.equal(d.find(p=>p.id==='timer:2').name,'Break');
  assert.equal(putWidget(d,d[1],d[1].id),d);
  d=removeWidget(removeWidget(d,'timer:1'),'timer:2');assert.equal(d.length,n);
  assert.equal(newPlaced('timer',d).id,'timer:1');
});
test('One step skips a hidden widget',()=>{
  const d=readDesk(['party','threads','session'].map(id=>({id})),'campaign'),shown=p=>p.id!=='threads';
  assert.deepEqual(ids(stepWidget(d,'session',-1,shown)),['session','party','threads']);
  assert.deepEqual(ids(stepWidget(d,'party',1,shown)),['threads','session','party']);
  assert.equal(stepWidget(d,'party',-1),d);
});
test('Widgets fit narrow pages, and the party gets the rows it needs',()=>{
  for(const width of [320,700,1000,1900])for(const w of DESK_WIDGETS)for(const size of Object.keys(w.sizes))
    assert.ok(spanOf({id:w.id,size},width,4)[0]<=columnsFor(width));
  assert.equal(partyRows(4,1600),1);assert.equal(partyRows(0,300),1);
  assert.equal(partyRows(4,780),2);assert.equal(partyRows(4,780,true),2);assert.equal(partyRows(6,780,true),3);assert.ok(partyRows(4,300)>=4);
});
test('Quick names have a table for everyone they offer',()=>{
  for(const p of PEOPLES)for(const part of ['First','Family'])assert.ok(stock[`Names/${p} ${part} Names`],p);
});

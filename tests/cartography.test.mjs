import test from 'node:test';
import assert from 'node:assert/strict';
import {original,mapLook,distanceBar,labelBox,labelLayout} from '../src/lib/maps/cartography.ts';
import {defaults,importStyle} from '../src/lib/styleSettings.ts';

test('an old map inherits the campaign, with only explicit map overrides taking priority',()=>{
  const campaign=mapLook({finish:'woodland',marker:'drop',compass:false,previews:false});
  const map=mapLook(campaign,{marker:'shield',tint:0,compass:true});
  assert.deepEqual(map,{...campaign,marker:'shield',tint:0,compass:true});
  assert.equal(campaign.marker,'drop');
  assert.deepEqual(mapLook(),original);
  const style=importStyle(JSON.parse(JSON.stringify({gamemasterStyle:1,style:{cartography:campaign}})),defaults);
  assert.deepEqual(style.cartography,campaign);
  assert.deepEqual(mapLook(campaign,{routeInk:'url(example)',finish:'constructor',line:'bad',markerSize:500,compass:'false',textSize:NaN}),{...campaign,markerSize:46});
});

test('the scale bar follows a calibrated image width and its unit through zoom',()=>{
  assert.equal(distanceBar(700),undefined);
  assert.equal(distanceBar(0,{perWidth:80,unit:'mi'}),undefined);
  assert.deepEqual(distanceBar(800,{perWidth:100,unit:'mi'}),{text:'10 mi',pixels:80});
  assert.deepEqual(distanceBar(1600,{perWidth:100,unit:'mi'}),{text:'5 mi',pixels:80});
  assert.deepEqual(distanceBar(800,{perWidth:1,unit:'km'}),{text:'0.1 km',pixels:80});
});

test('smart names favour prominent places, reserve marker space and reappear on zoom',()=>{
  const a={id:'a',title:'Lighthouse',x:80,y:120,size:28,priority:0};
  const b={...a,id:'b',x:140,priority:2};
  assert.deepEqual([...labelLayout([a,b],14)],[['b','below']]);
  assert.equal(labelLayout([a,{...b,x:280}],14).size,2);
  assert.equal(labelLayout([a,{...b,x:90,y:146}],14).has('a'),false);
  assert.equal(labelLayout([a,{...b,title:''}],14).has('a'),true);
  assert.equal(labelLayout([{...a,priority:3},{...b,priority:3}],14).size,2);
});

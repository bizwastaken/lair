import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignStyle,defaults,importStyle} from '../src/lib/styleSettings.ts';
import {PALETTES,colours,contrast} from '../src/lib/palettes.ts';

test('Style Settings preserves existing campaign choices',()=>{
  assert.deepEqual(campaignStyle({}),defaults);
  assert.equal(campaignStyle({pageStyle:'night',palette:'quiet'}).theme,'parchment');
  assert.equal(campaignStyle({pageStyle:'night',palette:'dungeon'}).theme,'dark');
  assert.equal(campaignStyle({pageStyle:'dark',palette:'quiet'}).theme,'dark');
  assert.equal(campaignStyle({pageStyle:'parchment'}).theme,'light');
  assert.equal(campaignStyle({pageStyle:'codex'}).theme,'light');
  assert.equal(campaignStyle({pageStyle:'wayfarer',palette:'tavern'}).theme,'parchment');
  assert.equal(campaignStyle({styleV1:{theme:'dark'}}).callouts,'tint');
  assert.equal(campaignStyle({styleV1:{callouts:'ruled'}}).callouts,'ruled');
  // Choices that were taken out are dropped, and the rest of the look stays.
  assert.deepEqual(campaignStyle({styleV1:{...defaults,theme:'dark',palette:'dungeon',mono:true,scroll:16,tabs:'bottom'}}),{...defaults,theme:'dark',palette:'dungeon'});
});

test('Pennants survive reopening a campaign and importing its appearance',()=>{
  const style=campaignStyle({styleV1:{callouts:'pennant'}});
  assert.equal(style.tableAmounts,true);
  assert.equal(campaignStyle({styleV1:{tableAmounts:false}}).tableAmounts,false);
  assert.equal(style.callouts,'pennant');
  assert.equal(importStyle({gamemasterStyle:1,style},defaults).callouts,'pennant');
  assert.equal(importStyle({gamemasterStyle:1,style:{callouts:'unknown'}},style).callouts,'pennant');
});

test('Page banners stay in every appearance unless they are hidden',()=>{
  for(const theme of ['parchment','light','dark']){
    // "Follow theme" was the old default and showed banners only in Parchment.
    assert.equal(campaignStyle({styleV1:{...defaults,theme,artwork:'theme'}}).artwork,'always');
    assert.equal(campaignStyle({styleV1:{...defaults,theme,artwork:'never'}}).artwork,'never');
  }
  assert.equal(campaignStyle({pageStyle:'dark'}).artwork,'always');
});

test('Style imports whitelist settings, bound numeric controls and never load CSS',()=>{
  const style=importStyle({'campaign-look@@cl-palette':'cl-pal-dungeon',
    'campaign-look@@cl-hide-hints':true,'campaign-look@@cl-infobox-left':true,
    'campaign-look@@cl-infobox-width':485,'ITS@@radius-s':0,'ITS@@file-line-width':860,
    'campaign-look@@cl-banded-headings':true, 'ITS@@scrollbar-width':8,
    'ITS@@ITS-Sidebar-Styling':'sidebar-tabs-underline',unknown:'ignore'},defaults);
  assert.deepEqual(style,{...defaults,theme:'dark',palette:'dungeon',width:860,corners:'square',hints:false,boxWidth:460,headings:'band'});
  const roundTrip=importStyle(JSON.parse(JSON.stringify({gamemasterStyle:1,style})),defaults);
  assert.deepEqual(roundTrip,style);
  const invalid=importStyle({gamemasterStyle:1,style:{theme:'broken',palette:'constructor',size:-10,spacing:NaN,
    accent:'url(example)',cards:'',name:'changed',hints:'false'}},defaults);
  assert.deepEqual(invalid,{...defaults,size:13});
  assert.throws(()=>importStyle({'something-else':1},defaults));
});

test('Controls and links remain readable across the presets and extreme accent choices',()=>{
  for(const palette of Object.keys(PALETTES)){
    for(const theme of ['light','dark','parchment']){
      for(const accent of ['','#000000','#ffffff','#888888','#00ff00']){
        const c=colours({...defaults,theme,palette,accent});
        for(const [text,background] of [[c.accent,c.note],[c.onAccent,c.accent],[c.onAccent,c.accentLite],
          [c.link,c.note],[c.faint,c.note],...c.h.map(h=>[h,c.note])]){
          assert.ok(contrast(text,background)>=4.5,[theme,palette,text,background].join(' '));
        }
      }
    }
  }
});

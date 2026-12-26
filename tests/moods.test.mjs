import test from 'node:test';
import assert from 'node:assert/strict';
import {folderFor,neighbour,readFolders,readMoods,readName,songsOf,splitTitle} from '../src/lib/tools/moods.ts';
const song=(rel,from)=>({kind:'audio',path:(from?'/x/':'/lib/')+rel,rel,url:rel,...(from?{from}:{})});
const P='Vault Assets/Music Player/';
const old=[P+'Background/Pirate - Background/A.mp3',P+'Background/Pirate - Combat/B.mp3',P+'Background/Boss - Combat/C.mp3',P+'Background/Obojima/Tapes/D.mp3',P+'Background/loose.mp3',P+'Ambience/Combat Camp/E.mp3','Vault Assets/Rules/voice.mp3'].map(r=>song(r));

test('The Music Player layout keeps its folders, sides and keys',()=>{
  const g=readFolders(old);
  assert.deepEqual(g.map(x=>[x.key,x.name,x.side]),[
    ['background/Boss - Combat','Boss','combat'],['ambience/Combat Camp','Combat Camp','ambience'],['background/Obojima','Obojima','calm'],
    ['background/Pirate - Background','Pirate','calm'],['background/Pirate - Combat','Pirate','combat'],['background/Unsorted','Unsorted','calm']]);
  assert.equal(g[2].playlists[0].key,'background/Obojima/Tapes');
  assert.ok(g.every(x=>!x.unsure&&!x.hidden));
});
test('Folders of one name are one mood',()=>{
  const m=readMoods(readFolders(old,{'background/Boss - Combat':{name:'pirate'}}));
  assert.deepEqual(m.map(x=>x.name.toLowerCase()),['combat camp','obojima','pirate','unsorted']);
  assert.deepEqual([m[2].calm.length,m[2].combat.length],[1,2]);
});
test('Any folder works: each folder inside it is a mood, sorted by name',()=>{
  const g=readFolders(['Songs/Tavern/a.mp3','Songs/Boss fights/b.mp3','Songs/Rain & Thunder/c.ogg','Songs/Deep Forest/d.mp3','Songs/Tavern/Elves/e.mp3'].map(r=>song(r,'music')));
  assert.deepEqual(g.map(x=>[x.name,x.side,x.unsure]),[['Boss fights','combat',false],['Deep Forest','ambience',true],['Rain & Thunder','ambience',false],['Tavern','calm',false]]);
  assert.equal(songsOf(g[3]).length,2);
  // One folder too high, a folder of loose songs, and one with Background and Ambience inside.
  assert.deepEqual(readFolders(['Top/DnD/Tavern/a.mp3','Top/DnD/Town/b.mp3'].map(r=>song(r,'music'))).map(x=>x.name),['Tavern','Town']);
  assert.deepEqual(readFolders(['Pirate/a.mp3','Pirate/b.mp3'].map(r=>song(r,'music'))).map(x=>x.name),['Pirate']);
  assert.deepEqual(readFolders(['Mine/Background/Boss - Combat/a.mp3','Mine/Ambience/Inn/b.mp3','Mine/Ambience/c.mp3'].map(r=>song(r,'music'))).map(x=>[x.name,x.side]),[['Ambience','ambience'],['Boss','combat'],['Inn','ambience']]);
});
test('Loose songs next to folders keep the folder name',()=>{
  assert.deepEqual(readFolders(['Songs/a.mp3','Songs/Town/b.mp3'].map(r=>song(r,'music'))).map(x=>x.name),['Songs','Town']);
});
test('What the user changed wins, and settles a guess',()=>{
  const [g]=readFolders([song('Songs/Forest/a.mp3','music')],{'music/Songs/Forest':{side:'calm',name:'Woods',hidden:true}});
  assert.deepEqual([g.name,g.side,g.channel,g.hidden,g.unsure],['Woods','calm','background',true,false]);
});
test('A song reached twice is listed once',()=>{
  const twice=[song(P+'Background/Town/a.mp3'),{...song('Music Player/Background/Town/a.mp3','music'),path:'/lib/'+P+'Background/Town/a.mp3'}];
  assert.equal(readFolders(twice).flatMap(songsOf).length,1);
});
test('Added songs land on the side they were added to',()=>{
  for(const [mood,side] of [['Tavern','calm'],['Tavern','combat'],['Tavern','ambience'],['Boss','calm'],['Deep Forest','calm'],['Rain','ambience']]){
    const [g]=readFolders([song(`Added music/${folderFor(mood,side)}/a.mp3`,'added')]);
    assert.deepEqual([g.name,g.side,g.unsure],[mood,side,false]);
  }
});
test('Titles split from their source, and stepping goes round',()=>{
  assert.deepEqual(splitTitle('Beach Cave - Mystery Dungeon - Explorers of Sky'),['Beach Cave','Mystery Dungeon - Explorers of Sky']);
  assert.deepEqual(splitTitle('Well-Earned Rest'),['Well-Earned Rest','']);
  const l=[{rel:'a'},{rel:'b'}];
  assert.equal(neighbour(l,'b',1).rel,'a');
  assert.equal(neighbour(l,'a',-1).rel,'b');
  assert.equal(neighbour([],'a',1),undefined);
  assert.equal(readName('Warm Hearth').side,'calm');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { cardProps, currentIds, followOwners, followSheets, playerId, playerList, sheetRow, linkedPortrait, linkParty, matchNotes, mergeSummons, noteFields } from '../src/lib/tools/webParty.ts';
import { turnOrder } from '../src/lib/tools/turnOrder.ts';

const row = (name, over = {}) => ({ id: name, name, side: 'party', init: null, bonus: 0, hp: 10, max: 10, temp: 0, ac: 10, conditions: [], ...over });
let n = 0;
const options = (over = {}) => ({ uid: () => 'u' + n++, conditions: ['Prone', 'Frightened'], removed: [], rolls: true, ...over });
const wolf = { id: 'w', name: 'Wolf', init: 2, hp: 11, hpMax: 11, temp: 0, ac: 12, conditions: [] };

test('party rows find their website character by memory, name, then a unique first name', () => {
  const rows = [row('Élan Dusk'), row('Borin'), row('Sam Reed'), row('Sam Oak'), row('Nickname', { page: 'p1' }), row('Goblin', { side: 'foe' })];
  linkParty(rows, [
    { characterId: 'e', name: 'elan dusk' }, { characterId: 'b', name: 'Borin Stone' },
    { characterId: 's', name: 'Sam' }, { characterId: 'n', name: 'Something Else' }, { characterId: 'g', name: 'Goblin' },
  ], { p1: 'n' });
  assert.deepEqual(rows.map((r) => r.character), ['e', 'b', undefined, undefined, 'n', undefined]);
  assert.equal(linkParty(rows, [{ characterId: 'e', name: 'Borin' }]), false);
});

test('sharing summons follow their owner and others wait for a roll', () => {
  let list = [row('Ari', { character: 'a', init: 12 }), row('Orc', { side: 'foe', init: 12 })];
  mergeSummons(list, [{ characterId: 'a', name: 'Ari', summons: [wolf, { ...wolf, id: 'b', name: 'Beast', shares: true }] }], options());
  list = followOwners(list);
  assert.deepEqual(list.map((r) => [r.name, r.init]), [['Ari', 12], ['Beast', 12], ['Orc', 12], ['Wolf', null]]);
  list[0].init = 20;
  assert.equal(followOwners(list)[1].init, 20);
});

test('a player roll replaces an automatic number but never the DM’s', () => {
  const list = [row('Ari', { character: 'a', init: 12 })];
  const send = (over, opts) => mergeSummons(list, [{ characterId: 'a', name: 'Ari', summons: [{ ...wolf, ...over }] }], options(opts));
  send({ roll: 19 }, { rolls: false });
  assert.equal(list[1].init, null, 'a roll from before this fight is ignored');
  Object.assign(list[1], { init: 4 });
  list[1].summon.auto = true;
  assert.equal(send({ roll: 9 }), true);
  assert.equal(list[1].init, 9);
  assert.equal(send({ roll: 9 }), false, 'no news, no change');
  list[1].init = 15;
  send({ roll: 9, hp: 6 });
  assert.equal(list[1].init, 15);
});

test('health follows the sheet only when the sheet changes', () => {
  const list = [row('Ari', { character: 'a' })];
  const send = (over) => mergeSummons(list, [{ characterId: 'a', name: 'Ari', summons: [{ ...wolf, ...over }] }], options());
  send({});
  list[1].hp = 3;
  send({ roll: 5 });
  assert.equal(list[1].hp, 3);
  send({ hp: 8, conditions: ['prone', 'Mystery'] });
  assert.equal(list[1].hp, 8);
  assert.deepEqual(list[1].conditions, ['Prone']);
});

test('dismissed summons leave, removed ones stay out, and missing data changes nothing', () => {
  const list = [row('Ari', { character: 'a' }), row('Wolf', { side: 'foe' })];
  const member = { characterId: 'a', name: 'Ari' };
  mergeSummons(list, [{ ...member, summons: [wolf] }], options());
  assert.equal(list[2].name, 'Wolf (Ari)');
  assert.equal(mergeSummons(list, [member], options()), false);
  mergeSummons(list, [{ ...member, summons: [] }], options());
  assert.equal(list.length, 2);
  mergeSummons(list, [{ ...member, summons: [wolf] }], options({ removed: ['a w'] }));
  assert.equal(list.length, 2);
  mergeSummons(list, [{ characterId: 'zed', name: 'Zed', summons: [wolf] }], options());
  assert.equal(list.length, 2, 'summons wait until their owner is in the fight');
});

test('players see whose summon it is but not its health', () => {
  const list = [row('Ari', { id: 'p', character: 'a', init: 12 }), row('Wolf', { id: 'w', side: 'ally', init: 9, hp: 3, summon: { owner: 'a', key: 'w' } })];
  assert.deepEqual(turnOrder({ started: true, list, turn: 0, round: 1 }).rows, [
    { id: 'p', kind: 'party', name: 'Ari', init: 12, characterId: 'a' },
    { id: 'w', kind: 'enemy', faction: 'friendly', enemyNumber: 1, name: 'Wolf', revealName: true, init: 9, revealDetails: true, revealHp: false, revealAc: false, summonOf: 'a' },
  ]);
});

test('notes are matched to website players, and the DM’s own choice wins', () => {
  const notes = [{ id: 'n1', title: 'Toro' }, { id: 'n2', title: 'Yasei' }, { id: 'n3', title: 'Old hero' }];
  const members = [{ characterId: 't', name: 'Toro Tidewalker' }, { characterId: 'y', name: 'Yasei' }, { characterId: 'l', name: 'Lucan' }];
  assert.deepEqual(matchNotes(members, notes, {}), { t: { note: 'n1', linked: false }, y: { note: 'n2', linked: false }, l: { note: '', linked: false } });
  assert.deepEqual(matchNotes(members, notes, { n3: 't', gone: 'l' }).t, { note: 'n3', linked: true });
  assert.equal(matchNotes(members, notes, { gone: 'l' }).l.linked, false);
});

test('a new note starts with what the sheet knows and nothing else', () => {
  assert.deepEqual(noteFields({ characterId: 't', name: 'Toro', player: 'Dana', sheet: { level: 5, ac: 20, hp: 0, hpMax: 41, initiative: -1, species: 'Human', classes: [{ name: 'Fighter', level: 3 }, { name: 'Wizard', level: 2 }], passives: { perception: 12 } } }),
    { player: 'Dana', ancestry: 'Human', class: 'Fighter 3 / Wizard 2', level: 5, ac: 20, hp: 0, hp_max: 41, init: -1, pp: 12 });
  assert.deepEqual(noteFields({ characterId: 'x', name: 'X' }), {});
});

test('no note is an answer, and that name never takes a note again', () => {
  const notes = [{ id: 'n1', title: 'Toro' }], members = [{ characterId: 't', name: 'Toro' }];
  assert.deepEqual(matchNotes(members, notes, {}, ['t']), { t: { note: '', linked: true } });
  const rows = [row('Toro', { page: 'n1' })];
  assert.equal(linkParty(rows, members, {}, ['t']), false);
});

test('the player list is every note, then characters without one', () => {
  const notes = [{ id: 'n1', title: 'Toro' }, { id: 'n2', title: 'Offline' }];
  const members = [{ characterId: 't', name: 'Toro' }, { characterId: 'l', name: 'Lucan', sheet: { level: 3, ac: 15, hp: 4, hpMax: 20, initiative: 2 } }];
  const list = playerList(members, notes, {}, []);
  assert.deepEqual(list.map((p) => [p.id, p.title, p.character]), [['n1', 'Toro', 't'], ['n2', 'Offline', undefined], ['wayfarer:l', 'Lucan', 'l']]);
  const guest = sheetRow(members[1]);
  assert.deepEqual([guest.name, guest.hp, guest.max, guest.ac, guest.bonus, guest.level], ['Lucan', 4, 20, 15, 2, 3]);
  assert.equal(playerId(guest), 'wayfarer:l');
  assert.deepEqual(currentIds(['n2', 'wayfarer:l', 'wayfarer:x'], { n9: 'l' }), ['n2', 'n9', 'wayfarer:x']);
});

test('Wayfarer players follow their sheet, and the DM’s edits stay until the player changes that number', () => {
  const ari = (sheet) => [{ characterId: 'a', name: 'Ari', sheet }];
  const list = [row('Ari', { character: 'a' }), row('Borin')];
  assert.equal(followSheets(list, ari({ level: 4, hp: 30, hpMax: 32, ac: 15, initiative: 2 }), true), true);
  assert.deepEqual([list[0].level, list[0].hp, list[0].max, list[0].ac, list[0].bonus], [4, 30, 32, 15, 2]);
  list[0].hp = 12;
  assert.equal(followSheets(list, ari({ level: 4, hp: 30, hpMax: 32, ac: 15, initiative: 2 }), false), false);
  followSheets(list, ari({ level: 4, hp: 30, hpMax: 32, ac: 17, initiative: 2 }), false);
  assert.deepEqual([list[0].hp, list[0].ac], [12, 17]);
  followSheets(list, ari({ level: 5, hp: 25, hpMax: 38, ac: 17 }), false);
  assert.deepEqual([list[0].level, list[0].hp, list[0].max, list[0].bonus], [5, 25, 38, 2]);
  assert.deepEqual([list[1].hp, list[1].sheet], [10, undefined]);
  // A fight that was already under way keeps its numbers the first time.
  const late = [row('Ari', { character: 'a', hp: 3 })];
  followSheets(late, ari({ hp: 30 }), false);
  assert.equal(late[0].hp, 3);
});

test('a party card takes its numbers from the sheet and keeps the note’s where the sheet has none', () => {
  const note = { player: 'Dana', max_hp: 30, hp: 22, ac: 14, init: 1, pp: 11 };
  assert.equal(cardProps(note), note);
  assert.deepEqual(cardProps(note, { characterId: 'a', name: 'Ari', player: 'D', sheet: { hp: 0, hpMax: 38, ac: 16 } }), { ...note, hp: 0, hp_max: 38, ac: 16 });
});

test('conditions, temporary HP, exhaustion and concentration follow the player’s sheet', () => {
  const names = ['Prone', 'Poisoned', 'Stunned', 'Exhaustion', 'Concentrating'];
  const list = [row('Ari', { character: 'a' })];
  const send = (sheet, fresh = false) => followSheets(list, [{ characterId: 'a', name: 'Ari', sheet: { hp: 10, ...sheet } }], fresh, names);
  assert.equal(send({ temp: 5, conditions: ['prone', 'moon-touched'], exhaustion: 2, concentrating: true }, true), true);
  assert.deepEqual([list[0].temp, list[0].conditions, list[0].sheet.exhaustion], [5, ['Prone', 'Moon-touched', 'Exhaustion', 'Concentrating'], 2]);
  assert.equal(send({ temp: 5, conditions: ['prone', 'moon-touched'], exhaustion: 2, concentrating: true }), false, 'no news, no change');
  list[0].conditions.push('Stunned');
  list[0].timers = { Prone: { rounds: 2, ends: 'end' }, Stunned: { rounds: 1, ends: 'end' } };
  send({ temp: 0, conditions: ['poisoned'], exhaustion: 0, concentrating: false });
  assert.deepEqual(list[0].conditions, ['Stunned', 'Poisoned'], 'the DM’s own condition stays');
  assert.deepEqual(Object.keys(list[0].timers), ['Stunned']);
  list[0].conditions = ['Stunned'];
  send({ hp: 4, conditions: ['poisoned'], exhaustion: 0, concentrating: false });
  assert.deepEqual([list[0].hp, list[0].conditions], [4, ['Stunned']], 'one the DM took off stays off until the sheet changes');
});

test('conditions are left alone when the website sends none, and come in for a fight saved before they were followed', () => {
  const list = [row('Ari', { character: 'a', conditions: ['Prone'], sheet: { of: 'a', hp: 10 } })];
  followSheets(list, [{ characterId: 'a', name: 'Ari', sheet: { hp: 9 } }], false, ['Prone', 'Poisoned']);
  assert.deepEqual(list[0].conditions, ['Prone']);
  followSheets(list, [{ characterId: 'a', name: 'Ari', sheet: { hp: 9, conditions: ['poisoned'] } }], false, ['Prone', 'Poisoned']);
  assert.deepEqual(list[0].conditions, ['Prone', 'Poisoned']);
});

test('portraits follow confirmed party links only and respect pictures chosen by the DM', () => {
  const source = 'a'.repeat(64);
  const note = {id:'note', title:'Aria', subtype:'Party member', banner:''};
  const members = [{characterId:'pc',name:'Aria',portrait:source}];
  const links = {note:'pc'};
  assert.equal(linkedPortrait(note,members,{}), undefined);
  assert.equal(linkedPortrait(note,members,{note:'other'}), undefined);
  assert.equal(linkedPortrait(note,members,links), source);
  assert.equal(linkedPortrait({...note,subtype:'NPC'},members,links), undefined);
  assert.equal(linkedPortrait({...note,banner:'pictures/my-art.png'},members,links), undefined);
  const synced = {...note,banner:'pictures/wayfarer-'+source+'.png'};
  assert.equal(linkedPortrait(synced,[{characterId:'pc',portrait:'b'.repeat(64)}],links),'b'.repeat(64));
  assert.equal(linkedPortrait(synced,[{characterId:'pc'}],links), undefined);
});

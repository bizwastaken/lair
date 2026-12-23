import type { Combat } from './initiative.svelte';

// A strict allowlist. Hidden rows, names the DM hasn't shared and stat blocks stay on the DM's machine.
export function turnOrder(c: Combat) {
  if (!c.started || !c.list.length) return { running:false };
  const visible = c.list.filter(row => !row.hidden);
  const current = c.list[c.turn];
  const enemies = visible.filter(row => row.side !== 'party').map(row => row.id).sort();
  return {
    running:true, round:c.round, turn:current && !current.hidden ? current.id : null,
    rows:visible.map(row => row.side === 'party'
      ? { id:row.id, kind:'party', name:row.name, init:row.init, ...(row.character && { characterId:row.character }) }
      : { id:row.id, kind:'enemy', faction:row.side === 'ally' ? 'friendly' : 'hostile', enemyNumber:enemies.indexOf(row.id)+1,
          ...(!row.summon && row.reveal && { name:row.name, revealName:true, revealDetails:false,
            revealHp:row.reveal==='stats' && row.max>0, revealAc:row.reveal==='stats',
            ...(row.reveal==='stats' && { ac:row.ac, ...(row.max>0 && { hp:row.hp, maxHp:row.max }) }) }),
          // Players already know their own summons. Health and armour still stay here.
          ...(row.summon && { name:row.name, revealName:true, init:row.init, revealDetails:true, revealHp:false, revealAc:false, summonOf:row.summon.owner }) }),
  };
}

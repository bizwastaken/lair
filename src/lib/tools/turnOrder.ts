import type { Combat } from './initiative.svelte';

// A strict allowlist. Hidden rows, private names and stat blocks stay on the DM's machine.
export function turnOrder(c: Combat) {
  if (!c.started || !c.list.length) return { running:false };
  const visible = c.list.filter(row => !row.hidden);
  const current = c.list[c.turn];
  const enemies = visible.filter(row => row.side !== 'party').map(row => row.id).sort();
  return {
    running:true, round:c.round, turn:current && !current.hidden ? current.id : null,
    rows:visible.map(row => row.side === 'party'
      ? { id:row.id, kind:'party', name:row.name, init:row.init }
      : { id:row.id, kind:'enemy', faction:row.side === 'ally' ? 'friendly' : 'hostile', enemyNumber:enemies.indexOf(row.id)+1 }),
  };
}

<script lang="ts">
  // A creature's stat block from the compendium. Attack and damage numbers are
  // buttons that roll.
  import { app } from '../store.svelte';
  import { crOf, profBonus, vitals, type Entry } from './compendium.svelte';
  import { mod, roll, signed } from './dice';

  let { entry }: { entry: Entry } = $props();
  const s = $derived(entry.data);
  const v = $derived(vitals(entry));

  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function rich(t: unknown): string {
    const text = typeof t === 'string' ? t : Array.isArray((t as any)?.items) ? (t as any).items.map((i: any) => (typeof i === 'string' ? i : `${i.name ?? ''} ${i.entry ?? (i.entries ?? []).join(' ')}`)).join('\n') : typeof (t as any)?.entries === 'object' ? (t as any).entries.join(' ') : '';
    return esc(text)
      .replace(/`atk:([+-]?\d+)`/g, (_, b) => `<button class="r" data-roll="1d20${b.startsWith('-') ? b : '+' + b.replace('+', '')}">${b.startsWith('-') ? b : '+' + b.replace('+', '')}</button>`)
      .replace(/`damage:([^`]+)`/g, (_, x) => `<button class="r" data-roll="${x.replace(/\s/g, '')}">${x}</button>`)
      .replace(/`[a-z]+:([^`]+)`/g, '$1')
      .replace(/\{@\w+ ([^}|]+)[^}]*\}/g, '$1')
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\*(.+?)\*/g, '<i>$1</i>')
      .replace(/\n/g, '<br>');
  }

  function click(e: MouseEvent) {
    const b = (e.target as HTMLElement).closest('[data-roll]') as HTMLElement | null;
    if (!b) return;
    const r = roll(b.dataset.roll!);
    if (r) app.notify(`${entry.name}: ${b.dataset.roll} = ${r.total}${r.parts[0] ? ` (${r.parts.map((p) => p.rolls.join(', ')).join(' | ')})` : ''}`);
  }

  const ALIGN: Record<string, string> = { A: 'any alignment', U: 'unaligned', N: 'neutral', L: 'lawful', C: 'chaotic', G: 'good', E: 'evil', NX: 'neutral', NY: 'neutral' };
  const align = (a: unknown) => (Array.isArray(a) ? a.map((x) => (typeof x === 'string' ? ALIGN[x] ?? x : (x?.special ?? ''))).join(' ') : typeof a === 'string' ? a : '');
  const SIZE: Record<string, string> = { T: 'Tiny', S: 'Small', M: 'Medium', L: 'Large', H: 'Huge', G: 'Gargantuan' };
  const typeLine = $derived(
    [
      (s.size ?? []).map((x: string) => SIZE[x] ?? x).join(' or '),
      typeof s.type === 'string' ? s.type : s.type?.type ? `${s.type.type}${s.type.tags?.length ? ` (${s.type.tags.join(', ')})` : ''}` : '',
    ].filter(Boolean).join(' ') + (s.alignment ? `, ${align(s.alignment)}` : ''),
  );
  const speed = $derived(Object.entries(s.speed ?? {}).map(([k, x]) => (k === 'walk' ? `${typeof x === 'object' ? (x as any).number : x} ft.` : `${k} ${typeof x === 'object' ? (x as any).number : x} ft.`)).join(', '));
  const ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const list = (x: unknown) => (Array.isArray(x) ? x.map((i) => (typeof i === 'string' ? i : (i?.special ?? i?.immune ?? i?.resist ?? JSON.stringify(i)))).join(', ') : typeof x === 'string' ? x : '');
  const kv = (o: Record<string, number> | undefined) => Object.entries(o ?? {}).map(([k, x]) => `${k[0].toUpperCase()}${k.slice(1)} ${signed(Number(x))}`).join(', ');
  const sections = $derived([
    ['Traits', s.traits],
    ['Actions', s.actions],
    ['Bonus actions', s.bonus_actions],
    ['Reactions', s.reactions],
    ['Legendary actions', s.legendary_actions],
    ['Lair actions', s.lair_actions],
  ] as [string, any[] | undefined][]);
  const spells = $derived((s.spellcasting ?? []) as any[]);
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<article class="sb" onclick={click}>
  <h3>{entry.name}</h3>
  <p class="type">{typeLine}{entry.source ? ` · ${entry.source}` : ''}</p>
  <dl class="vitals">
    <div><dt>AC</dt><dd>{v.ac}</dd></div>
    <div><dt>HP</dt><dd>{v.hp}{#if v.formula} <button class="r" data-roll={v.formula.replace(/\s/g, '')}>{v.formula}</button>{/if}</dd></div>
    <div><dt>Initiative</dt><dd><button class="r" data-roll={`1d20${signed(v.init)}`}>{signed(v.init)}</button></dd></div>
    <div><dt>Speed</dt><dd>{speed}</dd></div>
  </dl>
  <div class="abil">
    {#each ABIL as a}
      {@const score = Number(s.abilities?.[a] ?? 10)}
      <div><span>{a.toUpperCase()}</span><b>{score}</b><button class="r" data-roll={`1d20${signed(mod(score))}`}>{signed(mod(score))}</button></div>
    {/each}
  </div>
  <dl class="lines">
    {#if s.saves}<div><dt>Saves</dt><dd>{kv(s.saves)}</dd></div>{/if}
    {#if s.skills}<div><dt>Skills</dt><dd>{kv(s.skills)}</dd></div>{/if}
    {#if s.damage_vulnerabilities}<div><dt>Vulnerable</dt><dd>{list(s.damage_vulnerabilities)}</dd></div>{/if}
    {#if s.damage_resistances}<div><dt>Resistant</dt><dd>{list(s.damage_resistances)}</dd></div>{/if}
    {#if s.damage_immunities}<div><dt>Immune</dt><dd>{list(s.damage_immunities)}{s.condition_immunities ? `; ${list(s.condition_immunities)}` : ''}</dd></div>
    {:else if s.condition_immunities}<div><dt>Immune</dt><dd>{list(s.condition_immunities)}</dd></div>{/if}
    <div><dt>Senses</dt><dd>{[list(s.senses), `Passive Perception ${s.passive_perception ?? 10}`].filter(Boolean).join(', ')}</dd></div>
    {#if s.languages}<div><dt>Languages</dt><dd>{list(s.languages)}</dd></div>{/if}
    <div><dt>CR</dt><dd>{crOf(entry) || '–'} (PB {signed(profBonus(crOf(entry)))})</dd></div>
  </dl>
  {#each sections as [title, items]}
    {#if items?.length}
      <h4>{title}</h4>
      {#each items as it}
        <p><b class="nm">{it.name}.</b> {@html rich({ entries: it.entries ?? [] })}</p>
      {/each}
    {/if}
  {/each}
  {#if spells.length}
    <h4>Spellcasting</h4>
    {#each spells as sp}
      <p><b class="nm">{sp.name}.</b> {(sp.headerEntries ?? []).join(' ')}</p>
      {#if sp.will?.length}<p class="spells">At will: {sp.will.join(', ')}</p>{/if}
      {#each Object.entries(sp.daily ?? {}) as [k, list]}
        <p class="spells">{k.replace('e', '')}/day{k.endsWith('e') ? ' each' : ''}: {(list as string[]).join(', ')}</p>
      {/each}
    {/each}
  {/if}
</article>

<style>
  .sb {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--ink-2);
  }
  h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 600;
    color: var(--ink);
  }
  .type {
    margin: 0 0 10px;
    font-style: italic;
    color: var(--ink-3);
    font-size: 12.5px;
  }
  dl {
    margin: 0;
  }
  dl div {
    display: flex;
    gap: 8px;
  }
  dt {
    flex: none;
    font-weight: 650;
    color: var(--ink);
  }
  dd {
    margin: 0;
  }
  .vitals,
  .lines {
    padding: 8px 0;
    border-top: 1px solid var(--line-strong);
  }
  .abil {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 4px;
    padding: 8px 0;
    border-top: 1px solid var(--line-strong);
    text-align: center;
  }
  .abil div {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .abil span {
    font-size: 11px;
    font-weight: 650;
    color: var(--ink-3);
  }
  .abil b {
    color: var(--ink);
    font-weight: 600;
  }
  h4 {
    margin: 12px 0 4px;
    padding-bottom: 3px;
    border-bottom: 1px solid var(--line-strong);
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 500;
    color: var(--accent);
  }
  p {
    margin: 0 0 6px;
  }
  .nm {
    color: var(--ink);
    font-style: italic;
  }
  .spells {
    padding-left: 12px;
    font-style: italic;
  }
  .sb :global(.r) {
    padding: 0 4px;
    border-radius: 4px;
    color: var(--accent);
    font-weight: 600;
    background: var(--accent-soft);
    font-size: inherit;
  }
  .sb :global(.r:hover) {
    background: var(--accent);
    color: var(--bg-app);
  }
</style>

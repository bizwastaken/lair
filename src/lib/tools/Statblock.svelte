<script lang="ts">
  // A creature's stat block from the compendium. Attack and damage numbers are
  // buttons that roll.
  import {app} from '../store.svelte';
  import {cap,words as list,speedLine} from './referenceFormat';
  import {spellGroups,spellMentions} from './creatureSpells';
  import { compendium, crOf, xpOf, profBonus, vitals, type Entry } from './compendium.svelte';
  import { mod, signed } from './dice';
  import {featureName,ruleText} from './statblockText';

  let { entry }: { entry: Entry } = $props();
  const s = $derived(entry.data);
  const v = $derived(vitals(entry));

  const scores = $derived({ abilities: s.abilities, pb: profBonus(crOf(entry)) });
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  void compendium.load();
  function rich(t: unknown,casting=false): string {
    const text = typeof t === 'string' ? t : Array.isArray((t as any)?.items) ? (t as any).items.map((i: any) => (typeof i === 'string' ? i : `${i.name ?? ''} ${i.entry ?? (i.entries ?? []).join(' ')}`)).join('\n') : typeof (t as any)?.entries === 'object' ? (t as any).entries.join(' ') : '';
    const plain=ruleText(text,scores)
      .replace(/\{@spell ([^}|]+)[^}]*\}/gi,'*$1*')
      .replace(/\x60spell:([^\x60|]+)[^\x60]*\x60/gi,'*$1*');
    let html='',at=0;
    for(const hit of spellMentions(plain,compendium.spellNames,casting)){
      html+=esc(plain.slice(at,hit.start))+'<button type="button" class="spell-link" data-spell="'+encodeURIComponent(hit.entry.slug)+'">'+esc(plain.slice(hit.start,hit.end))+'</button>';
      at=hit.end;
    }
    return (html+esc(plain.slice(at)))
      .replace(/`atk:([+-]?\d+)`/g, (_, b) => `<button type="button" class="r" data-roll="1d20${b.startsWith('-') ? b : '+' + b.replace('+', '')}">${b.startsWith('-') ? b : '+' + b.replace('+', '')}</button>`)
      .replace(/`(?:damage|dice):([0-9dD+\s-]+)`/g, (_, x) => `<button type="button" class="r" data-roll="${x.replace(/\s/g, '')}">${x}</button>`)
      .replace(/`[a-z]+:([^`]+)`/g, '$1')
      .replace(/\{@\w+ ([^}|]+)[^}]*\}/g, '$1')
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\*(.+?)\*/g, '<i>$1</i>')
      .replace(/\n/g, '<br>');
  }

  const ALIGN: Record<string, string> = { A: 'any alignment', U: 'unaligned', N: 'neutral', L: 'lawful', C: 'chaotic', G: 'good', E: 'evil', NX: 'neutral', NY: 'neutral' };
  const align = (a: unknown) => (Array.isArray(a) ? a.map((x) => (typeof x === 'string' ? ALIGN[x] ?? x : (x?.special ?? ''))).join(' ') : typeof a === 'string' ? a : '');
  const SIZE: Record<string, string> = { T: 'Tiny', S: 'Small', M: 'Medium', L: 'Large', H: 'Huge', G: 'Gargantuan' };
  const typeLine = $derived(
    [
      (Array.isArray(s.size)?s.size:[s.size??'']).map((x: string) => SIZE[x] ?? x).join(' or '),
      s.type?.type?.choose ? s.type.type.choose.join(' or ') : typeof s.type === 'string' ? cap(s.type)+(s.subtype?' ('+list(s.subtype)+')':'') : s.type?.type ? `${s.type.type}${s.type.tags?.length ? ` (${s.type.tags.join(', ')})` : ''}` : '',
    ].filter(Boolean).join(' ') + (s.alignment ? `, ${align(s.alignment)}` : ''),
  );
  const speed=$derived(speedLine(s.speed));
  const armor=$derived(Array.isArray(s.ac)?list(s.ac[0]?.from):'');
  const ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

  const kv = (o: Record<string, number> | undefined) => Object.entries(o ?? {}).map(([k, x]) => `${k[0].toUpperCase()}${k.slice(1)} ${signed(Number(x))}`).join(', ');
  const sections = $derived([
    ['Traits', s.traits],
    ['Actions', s.actions],
    ['Bonus actions', s.bonus_actions],
    ['Reactions', s.reactions],
    ['Legendary actions', s.legendary_actions],
    ['Lair actions', s.lair_actions],
  ] as [string, any[] | undefined][]);
  let tab=$state('');
  const tabs=$derived(sections.filter(([,items])=>items?.length).map(([title])=>title));
  const spells = $derived((s.spellcasting ?? []) as any[]);
</script>

<div class="sb" style:zoom={app.prefs.statText/100}>
  <p class="type">{cap(typeLine)}</p>
  <div class="rule"></div>
  <div class="top">
    <div><strong>Armor Class.</strong> {v.ac}{armor?' ('+armor+')':''}</div>
    <div><strong>Initiative</strong> <button type="button" class="r" data-label="Initiative" data-roll={'1d20'+signed(v.init)}>{signed(v.init)}</button> ({10+v.init})</div>
  </div>
  <div class="fact"><strong>Hit Points.</strong> {v.hp}{#if v.formula}{" "}(<button type="button" class="r" data-label="Hit points" data-roll={v.formula.replace(/\s/g,'')}>{v.formula}</button>){/if}</div>
  <div class="fact"><strong>Speed.</strong> {speed||'—'}</div>
  <div class="rule"></div>
  <div class="abil">
    {#each ABIL as a}
      {@const score=Number(s.abilities?.[a]??10)}
      <button type="button" title={'Roll '+a.toUpperCase()} data-label={a.toUpperCase()} data-roll={'1d20'+signed(mod(score))}><strong>{a.toUpperCase()}</strong>{score} ({signed(mod(score))})</button>
    {/each}
  </div>
  <div class="rule"></div>
  <dl class="lines">
    {#if s.saves}<div><dt>Saves</dt><dd>{kv(s.saves)}</dd></div>{/if}
    {#if s.skills}<div><dt>Skills</dt><dd>{kv(s.skills)}</dd></div>{/if}
    {#if list(s.damage_vulnerabilities)}<div><dt>Vulnerable</dt><dd>{list(s.damage_vulnerabilities)}</dd></div>{/if}
    {#if list(s.damage_resistances)}<div><dt>Resistant</dt><dd>{list(s.damage_resistances)}</dd></div>{/if}
    {#if list(s.damage_immunities)}<div><dt>Immune</dt><dd>{list(s.damage_immunities)}{list(s.condition_immunities) ? `; ${list(s.condition_immunities)}` : ''}</dd></div>
    {:else if list(s.condition_immunities)}<div><dt>Immune</dt><dd>{list(s.condition_immunities)}</dd></div>{/if}
    <div><dt>Senses</dt><dd>{[list(s.senses), `Passive Perception ${s.passive_perception ?? (10+(s.skills?.perception??mod(s.abilities?.wis??10)))}`].filter(Boolean).join(', ')}</dd></div>
    <div><dt>Languages</dt><dd>{list(s.languages)||'—'}</dd></div>
    <div><dt>Challenge</dt><dd>{crOf(entry) || '–'} ({xpOf(entry).toLocaleString()} XP · PB {signed(profBonus(crOf(entry)))})</dd></div>
  </dl>
  {#if tabs.length&&app.prefs.statTabs}
    <div class="rule"></div>
    <nav>{#each tabs as name}
      <button type="button" aria-pressed={name===(tabs.includes(tab)?tab:tabs[0])} class:selected={name===(tabs.includes(tab)?tab:tabs[0])} onclick={()=>tab=name}>{name}</button>
    {/each}</nav>
  {/if}
  {#each sections as [title, items]}
    {#if items?.length && (!app.prefs.statTabs || title===(tabs.includes(tab)?tab:tabs[0]))}
      {#if !app.prefs.statTabs}<h4>{title}</h4>{/if}
      {#each items as it}
        {@const feature=featureName(it)}
        <p><b class="nm">{feature.name}{#if feature.limit}{" "}({#if feature.rolls}<button type="button" class="r" title="Roll to recharge" data-label={feature.name+' recharge'} data-roll="1d6">{feature.limit}</button>{:else}{feature.limit}{/if}){/if}.</b> {@html rich({ entries: it.entries ?? [] },/spellcasting|magic/i.test(feature.name)||/\bspells?\b/i.test(String(it.entries)))}</p>
      {/each}
    {/if}
  {/each}
  {#if spells.length}
    <h4>Spellcasting</h4>
    {#each spells as sp}
      <p>{#if sp.name}<b class="nm">{sp.name}.</b>{/if} {@html rich({ entries: sp.headerEntries ?? [] },true)}</p>
      {#each spellGroups(sp) as group}
        <p class="spells">{group.label}: {#each group.names as name,i}{i?', ':''}{@html rich(name,true)}{/each}</p>
      {/each}
      {#if sp.footerEntries?.length}<p>{@html rich({entries:sp.footerEntries},true)}</p>{/if}
    {/each}
  {/if}
</div>
<style>
  .top{display:flex;justify-content:space-between;flex-wrap:wrap;gap:3px}
  .abil{display:grid;grid-template-columns:repeat(6,1fr);padding:1px 0;font-size:12.5px}
  .abil button{font:inherit;display:grid;gap:2px;text-align:center;color:var(--card-ink);padding:0}
  .abil button:hover,nav button:hover,nav button.selected{background:var(--card-tint)}
  dl{margin:0}
  dl div{margin:2px 0}
  dt,dd{display:inline;margin:0}
  dt{font-weight:700;color:var(--card-red)}
  dt::after{content:'. '}
  nav{display:flex;flex-wrap:wrap;border-bottom:1px solid var(--card-red);margin:7px 0 8px;gap:2px}
  nav button{font:700 11px var(--font-ui);text-transform:uppercase;letter-spacing:.06em;padding:4px 10px;color:var(--card-red)}
  .nm{font-weight:700;font-style:italic}
  h4{margin:8px 0 4px;font:600 18px var(--font-display);font-variant:small-caps;color:var(--card-red)}
  p{margin:7px 0}
  .spells{font-style:italic}
  .sb :global(.spell-link){font:inherit;color:var(--card-red);text-decoration:underline;text-underline-offset:2px;text-decoration-thickness:1px;padding:0;text-align:left}
  .sb :global(.spell-link:hover){background:var(--card-tint)}
  @container(max-width:322px){.abil{grid-template-columns:repeat(3,1fr);gap:5px}}
</style>

<script lang="ts">
  // Initiative tracker: the party comes from their pages, creatures from the
  // compendium. Type a number in the HP box and press Enter to deal damage,
  // +5 to heal, or t5 for temporary hit points.
  import { api } from '../api';
  import { wayfarer } from '../tools/wayfarer.svelte';
  import Icon from '../components/Icon.svelte';
  import { showMenu } from '../contextmenu.svelte';
  import { app } from '../store.svelte';
  import { compendium, xpOf, crOf, type Entry } from '../tools/compendium.svelte';
  import { drawer } from '../tools/reference.svelte';
  import { CONDITIONS, initiative, type Combatant } from '../tools/initiative.svelte';
  import { signed } from '../tools/dice';

  import {showTool} from '../toolkit.svelte';
  import Budget from '../tools/Budget.svelte';
  import {award} from '../tools/tableMath';
  let {inspect,paired=false}:{inspect?:(slug:string)=>void; paired?:boolean}=$props();
  let list:HTMLOListElement;
  // Keep the turn in view inside the roster, without scrolling the underlying note.
  $effect(()=>{
    const id=initiative.current?.id;
    if(!id||!list)return;
    function reveal(){
      const row=list.querySelector<HTMLElement>('.turn');
      if(!row)return;
      const bounds=list.getBoundingClientRect(),rect=row.getBoundingClientRect();
      if(rect.top<bounds.top)list.scrollTop+=rect.top-bounds.top;
      else if(rect.bottom>bounds.bottom)list.scrollTop+=rect.bottom-bounds.bottom;
    }
    const observer=new ResizeObserver(reveal);
    observer.observe(list);
    return ()=>observer.disconnect();
  });
  initiative.sync();
  compendium.load();
  const c = $derived(initiative.combat);
  let q = $state('');
  let count = $state(1);
  let searching = $state(false);
  let adding = $state(false);
  const hits = $derived(q.trim().length >= 2 ? compendium.search(q, ['monster'], 12) : []);
  let hpEdit = $state<Record<string, string>>({});

  function focusSearch() {
    searching = true;
    compendium.load();
  }

  function add(e: Entry) {
    initiative.addCreature(e, count);
    q = '';
    count = 1;
  }

  function addTyped() {
    if (hits[0]) return add(hits[0]);
    initiative.addCustom(q);
    q = '';
  }

  function applyHp(x: Combatant) {
    const t = (hpEdit[x.id] ?? '').trim();
    if (!t) return;
    const n = Number(t.replace(/^[+t]/i, ''));
    if (!Number.isFinite(n)) return;
    if (/^t/i.test(t)) initiative.update(x.id, { temp: Math.max(0, n) });
    else initiative.hurt(x.id, t.startsWith('+') ? -n : n);
    hpEdit[x.id] = '';
  }

  function open(x: Combatant, e: MouseEvent) {
    const entry = initiative.entry(x);
    if (entry && inspect) inspect(entry.slug);
    else if (entry) drawer.showEntry(entry);
    else if (x.page) app.openPage(x.page, e);
  }

  function rowMenu(e: MouseEvent, x: Combatant) {
    showMenu(e, [
      ...(x.slug || x.page ? [{ label: x.slug ? 'Show stat block' : 'Open page', icon: x.slug ? 'scroll-text' : 'file-text', run: () => open(x, e) }] : []),
      { label:'Edit combat stats', icon:'pencil', run:()=>{editing=x.id} },
      { label: 'Full health', icon: 'heart', run: () => initiative.update(x.id, { hp: x.max, temp: 0 }) },
      { label: x.hidden ? 'Show to players' : 'Hide from players', icon: x.hidden ? 'eye' : 'eye-off', run: () => initiative.update(x.id, { hidden: !x.hidden }) },
      { sep: true },
      ...CONDITIONS.map((k) => ({ label: `${x.conditions.includes(k) ? '✓ ' : ''}${k}`, run: () => initiative.toggleCondition(x.id, k) })),
      { sep: true },
      { label: 'Remove from fight', icon: 'x', danger: true, run: () => initiative.remove(x.id) },
    ]);
  }

  const xp=(x:Combatant)=>{
    const e=initiative.entry(x);
    return x.xp??(e?xpOf(e):award(x.cr??''));
  };
  let editing=$state('');
  const pct = (x: Combatant) => (x.max ? Math.max(0, Math.min(100, (x.hp / x.max) * 100)) : 0);
</script>

<div class="init" class:paired>
  <div class="bar">
    {#if c.started}
      <span class="round">Round {c.round}</span>
      <button class="btn sm" title="Previous turn" onclick={() => initiative.next(-1)}><Icon name="skip-back" size={13} /></button>
      <button class="btn primary sm" onclick={() => initiative.next(1)}>Next turn <Icon name="skip-forward" size={13} /></button>
      <button class="btn sm ghost end" onclick={() => initiative.end()}>End fight</button>
    {:else}
      <button class="btn primary launch" onclick={() => initiative.start()} disabled={!c.list.length}><Icon name="swords" size={15} /> Start Combat</button>
    {/if}
    <button class="btn icon ghost" title="Undo last change" aria-label="Undo last change" disabled={!initiative.previous} onclick={()=>initiative.undo()}><Icon name="rotate-ccw" size={15}/></button>
  </div>
  <Budget levels={c.list.filter(x=>x.side==='party').map(x=>x.level||1)} xp={c.list.reduce((n,x)=>n+(x.side==='foe'?xp(x):0),0)}/>

  {#if api.backend === 'sqlite'}
    <details class="sync">
      <summary>Wayfarer · {wayfarer.linked ? wayfarer.status : 'Initiative sync'}</summary>
      {#if wayfarer.linked}
        <p>{wayfarer.campaigns.find(x => x.id === wayfarer.linked)?.name} · End the fight to clear the published order.</p>
        {#if wayfarer.status.startsWith('Sync failed')}<button class="btn sm" onclick={() => wayfarer.update(c)}>Retry</button>{/if}
      {:else}
        <p>Share turns, round, party names and initiative for this session. Other combatants are anonymous. Hidden rows are skipped.</p>
        {#if wayfarer.code}
          <input aria-label="Wayfarer approval URL" class="input" readonly value={'https://wayfarerclient.party/play.html?device='+wayfarer.code} onfocus={e => e.currentTarget.select()} />
          <p>Open this address in your browser. Code <strong>{wayfarer.code}</strong></p>
        {/if}
        <p aria-live="polite">{wayfarer.status}</p>
        {#if wayfarer.campaigns.length}
          {#each wayfarer.campaigns as campaign}
            <button class="btn sm" onclick={() => wayfarer.link(campaign.id,c)}>Sync to {campaign.name}</button>
          {/each}
        {:else}
          <button class="btn sm" disabled={wayfarer.busy} onclick={() => wayfarer.connect()}>{wayfarer.code ? 'Check approval' : 'Connect Wayfarer'}</button>
        {/if}
      {/if}
      {#if wayfarer.status}<button class="btn sm ghost" onclick={() => wayfarer.reset()}>Disconnect</button>{/if}
    </details>
  {/if}
  {#if !paired||!c.started||adding}
  <div class="add">
    <Icon name="search" size={13} />
    <input
      class="q"
      placeholder={compendium.status === 'missing' ? 'Add by name (no compendium in this world)' : 'Add a creature from the compendium'}
      bind:value={q}
      onfocus={focusSearch}
      onblur={() => setTimeout(() => (searching = false), 150)}
      onkeydown={(e) => e.key === 'Enter' && addTyped()}
    />
    <input class="count" type="number" min="1" max="20" title="How many" bind:value={count} onfocus={focusSearch} onblur={() => setTimeout(() => (searching = false), 150)} onkeydown={(e) => e.key === 'Enter' && addTyped()} />
    {#if searching && hits.length}
      <div class="hits">
        {#each hits as h (h.slug)}
          <button onmousedown={(e) => e.preventDefault()} onclick={() => add(h)}>
            <span>{h.name}</span><span class="muted">CR {crOf(h) || '–'} · {h.source}</span>
          </button>
        {/each}
      </div>
    {:else if searching && compendium.status === 'loading'}
      <div class="hits"><p class="muted">Opening the compendium…</p></div>
    {/if}
  </div>

  {/if}
  <div class="row labels"><span>Init</span><span>Name</span><span>AC</span><span>HP · Temp</span><span></span></div>
  <ol class="list" bind:this={list}>
    {#each c.list as x, i (x.id)}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <li class="row {x.side}" class:turn={c.started && i === c.turn} class:down={x.max > 0 && x.hp <= 0} oncontextmenu={(e) => rowMenu(e, x)}>
        <input
          class="ini"
          type="number"
          title={`Initiative (bonus ${signed(x.bonus)})`}
          value={x.init ?? ''}
          placeholder={signed(x.bonus)}
          onchange={(e) => initiative.update(x.id, { init: e.currentTarget.value === '' ? null : Number(e.currentTarget.value) })}
        />
        <div class="who">
          <button class="name" onclick={(e) => open(x, e)}>{x.name}{#if x.hidden}<Icon name="eye-off" size={11} />{/if}</button>
          {#if x.conditions.length}
            <div class="conds">{#each x.conditions as k}<button class="cond" title="Remove" onclick={() => initiative.toggleCondition(x.id, k)}>{k}</button>{/each}</div>
          {/if}
        </div>
        <span class="ac" title="Armour class"><Icon name="shield" size={12} />{x.ac}</span>
        <div class="hp" title="Type damage and press Enter. +5 heals, t5 gives 5 temporary HP.">
          <div class="hpbar"><span style:width={`${pct(x)}%`}></span></div>
          <span class="hpn">{x.hp}{#if x.max}/{x.max}{/if}{#if x.temp}<em> +{x.temp}</em>{/if}</span>
          <input class="dmg" placeholder="±" bind:value={hpEdit[x.id]} onkeydown={(e) => e.key === 'Enter' && applyHp(x)} />
        </div>
        <button title="Combatant options" aria-label={'Options for '+x.name} onclick={e=>rowMenu(e,x)}><Icon name="ellipsis" size={16}/></button>
        {#if editing===x.id}
          <form class="stats" onsubmit={e=>{
            e.preventDefault();
            const fields=new FormData(e.currentTarget);
            const max=Number(fields.get('max'));
            initiative.update(x.id,{max,hp:Math.min(max||Infinity,Number(fields.get('hp'))),ac:Number(fields.get('ac')),temp:Number(fields.get('temp')),level:Number(fields.get('level'))||undefined});
            editing='';
          }}>
            {#each [['HP','hp',x.hp],['Max','max',x.max],['Temp','temp',x.temp],['AC','ac',x.ac],...(x.side==='party'?[['Level','level',x.level||1]]:[])] as [label,key,value]}
              <label>{label}<input class="input" type="number" name={String(key)} value={Number(value)} required min={key==='level'?1:0} max={key==='level'?20:99999}/></label>
            {/each}
            <button class="btn small" type="submit">Apply</button>
            <button class="btn icon ghost" type="button" title="Cancel" onclick={()=>editing=''}><Icon name="x" size={14}/></button>
          </form>
        {/if}
      </li>
    {:else}
      <li class="empty muted">Add your party and a few creatures, then press Start. Right-click anyone for conditions.</li>
    {/each}
  </ol>
  <div class="bar bottom">
    <button class="btn sm" onclick={() => initiative.addParty()}><Icon name="users" size={13} /> Add party</button>
    {#if paired&&c.started}
      <button class="btn sm" aria-expanded={adding} onclick={()=>adding=!adding}><Icon name="plus" size={13}/>Creature</button>
    {/if}
    {#if !c.started}<button class="btn sm" onclick={() => initiative.rollMissing()} disabled={!c.list.length}><Icon name="dices" size={13} /> Roll creatures</button>{/if}
    <button class="btn sm end" onclick={()=>showTool('Encounter Builder')}>Saved encounters</button>
  </div>
</div>

<style>
  .init.paired{gap:6px;min-height:255px}
  .paired .row{padding-block:3px}
  .paired .row .ini{padding-block:2px;font-size:14px}
  .paired .bottom .btn{padding:5px 6px}
  .paired .bottom{gap:3px}
  .paired .bar{flex-shrink:0}
  .paired .name{font-size:13px}
  .paired .round{white-space:nowrap}
  .paired .add{flex-shrink:0}
  @container(max-width:405px){
    .init .bar{gap:3px}
    .init .bar .btn{padding-inline:5px;font-size:12px}
    .init .bar .round{font-size:15px}
    .init .row{gap:4px}
  }
  .paired .list{flex:1 0 68px;min-height:68px;overscroll-behavior:contain}
  .paired .row.labels{margin-bottom:-5px}
  .paired .hits{max-height:min(180px,22dvh)}
  .stats{display:flex;align-items:end;grid-column:1/-1;gap:5px;font-size:11px;padding:6px 0}
  .stats label{min-width:0;flex:1}
  .stats input{display:block;width:100%;min-width:0;padding:4px 2px}
  .launch{flex:1;justify-content:center}
  .bottom{flex-wrap:wrap}
  .bottom .btn{padding:6px 8px;font-size:12px}
  .row.labels{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--ink-2);margin-bottom:-10px}
  .row .ini{width:42px}
  .row .name{white-space:normal;overflow-wrap:anywhere}
  .row button{color:var(--ink)}
  .sync { font-size:12px; color:var(--ink-2); max-height:165px; overflow:auto; flex-shrink:0; }
  .sync summary { cursor:pointer; }
  .sync p { margin:5px 0; }
  .init {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .end {
    margin-left: auto;
  }
  .round {
    font-family: var(--font-display);
    font-size: 17px;
    color: var(--accent);
    margin-right: 4px;
  }
  .add {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 8px;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    color: var(--ink-3);
  }
  .add input {
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 13px;
    outline: none;
  }
  .q {
    flex: 1;
    padding: 7px 0;
  }
  .count {
    width: 40px;
    text-align: right;
  }
  .hits {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(100% + 4px);
    z-index: 5;
    max-height: 260px;
    overflow: auto;
    padding: 4px;
    background: var(--bg-raised);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-sm);
    box-shadow: var(--shadow);
  }
  .hits p {
    margin: 6px 8px;
    font-size: 13px;
  }
  .hits button {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
    padding: 6px 8px;
    border-radius: 6px;
    font-size: 13px;
    text-align: left;
    color: var(--ink);
  }
  .hits button:hover {
    background: var(--glass-soft);
  }
  .hits .muted {
    font-size: 12px;
    white-space: nowrap;
  }
  .list {
    flex: 1;
    min-height: 0;
    overflow: auto;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .row {
    display: grid;
    grid-template-columns: 42px minmax(0,1fr) 34px min(37%,140px) 18px;
    align-items: center;
    gap: 6px;
    padding: 7px 3px;
    border-left: 3px solid transparent;
    border-bottom: 1px solid var(--line);
  }
  .row.party {
    border-left-color: color-mix(in srgb, var(--accent) 55%, transparent);
  }
  .row.foe {
    border-left-color: color-mix(in srgb, #c0504d 70%, transparent);
  }
  .row.turn {
    background: var(--accent-soft);
  }
  .row.down .name {
    text-decoration: line-through;
    color: var(--ink-4);
  }
  .ini {
    width: 46px;
    padding: 4px 6px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    text-align: center;
    appearance: textfield;
    -moz-appearance: textfield;
  }
  .ini::-webkit-inner-spin-button,
  .count::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
  .ini::placeholder {
    color: var(--ink-4);
    font-weight: 400;
    font-size: 13px;
  }
  .who {
    min-width: 0;
  }
  .name {
    display: flex;
    align-items: center;
    gap: 5px;
    max-width: 100%;
    font-size: 14px;
    font-weight: 550;
    color: var(--ink);
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .name:hover {
    color: var(--accent);
  }
  .conds {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin-top: 3px;
  }
  .cond {
    padding: 0 6px;
    border-radius: 4px;
    font-size: 11px;
    background: color-mix(in srgb, var(--ink) 8%, transparent);
    color: var(--ink-2);
  }
  .cond:hover {
    text-decoration: line-through;
  }
  .ac {
    display: flex;
    align-items: center;
    gap: 3px;
    font-size: 13px;
    color: var(--ink-2);
  }
  .hp {
    display: grid;
    grid-template-columns: 1fr 44px;
    grid-template-rows: auto auto;
    gap: 2px 6px;
    align-items: center;
  }
  .hpbar {
    height: 5px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--ink) 8%, transparent);
    overflow: hidden;
  }
  .hpbar span {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width 0.3s ease;
  }
  .hpn {
    grid-row: 2;
    font-size: 12px;
    color: var(--ink-2);
  }
  .hpn em {
    color: var(--accent);
    font-style: normal;
  }
  .dmg {
    grid-row: 1 / 3;
    grid-column: 2;
    width: 44px;
    padding: 4px 6px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 13px;
    text-align: center;
  }
  .empty {
    padding: 14px 4px;
    font-size: 13px;
  }
</style>

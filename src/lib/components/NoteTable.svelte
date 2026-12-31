<script lang="ts">
  import type {Person} from '../people';
  import type { Field, Page, PageSummary, PageType } from '../types';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import { app } from '../store.svelte';
  import { allFields } from '../props/fields';
  import { compareValues, defaultColumns } from '../props/reference';
  import { cardTypeIds } from '../seed';
  import { newestFirst } from '../sessions';
  import { fmtStored } from '../calendar';
  import { linkTitle } from '../links';
  import Icon from './Icon.svelte';

  let { type, pages, party, collection, cast }: { cast?:Person[]; type: PageType; pages: PageSummary[]; party: boolean; collection: string } = $props();
  let full = $state.raw<Page[]>([]);
  let loading = $state(true);
  let failed = $state(false);
  let retry = $state(0);
  let width = $state(0);
  let query = $state('');
  let choosing = $state(false);
  let sortKey = $state('');
  let direction = $state(1);
  const kind = $derived([...cardTypeIds(app.types)].find(([,id]) => id === type.id)?.[0] ?? type.id);
  const paths=$derived(new Map(cast?.map(p=>[p.page.id,p.spot.filter(name=>p.spot.length===1 || app.pageByTitle.get(name.toLowerCase())?.subtype!=='World').reverse().join(' › ')])));
  const sessions = $derived(kind === 'session');
  const icons = $derived(new Map(app.templatesFor(type.id).map(t => [t.subtype, t.icon])));
  const setting = $derived('noteTableColumns.' + collection);
  const custom = $derived(app.settings[setting] as string[] | null | undefined);

  $effect(() => {
    void retry;
    const ids = pages.map(p => p.id);
    let current = true;
    loading = true;
    failed = false;
    async function load() {
      const result: Page[] = [];
      for (let i = 0; i < ids.length && current; i += 24) {
        const batch = await Promise.all(ids.slice(i, i + 24).map(id => app.readNote(id)));
        for (const page of batch) if (page) result.push(page);
      }
      if (current) full = result;
    }
    load().catch(() => { if (current) failed = true; })
      .finally(() => { if (current) loading = false; });
    return () => { current = false; };
  });

  const fields = $derived.by(() => {
    const byKey = new Map<string, Field>();
    if (type.subtypes.length || full.some(p => p.subtype))
      byKey.set('subtype', {key:'subtype', label:'Kind', kind:'text'});
    for (const f of type.fields) byKey.set(f.key, f);
    for (const p of full) for (const f of allFields(p, type))
      if (!byKey.has(f.key)) byKey.set(f.key, f);
    byKey.delete('title');
    if (party || sessions) byKey.delete('subtype');
    if (sessions) {
      byKey.set('summary',{key:'summary',label:'What happened',kind:'text'});
      if(!byKey.has('date'))byKey.set('date',{key:'date',label:'Date',kind:'date'});
    }
    return byKey;
  });

  function value(page: Page, key: string) {
    if (key === 'title') return page.title;
    if (cast && key==='location') return paths.get(page.id)??'';
    if (key === 'subtype') return page.subtype || '';
    if (sessions && key === 'summary' && page.summary) return page.summary;
    const v = page.props[key];
    if (v == null) return '';
    if (typeof v === 'boolean') return v ? 'Yes' : 'No';
    return (Array.isArray(v) ? v : [v]).map(x => linkTitle(String(x).trim())).filter(Boolean).join(', ');
  }
  function display(raw: string, field: Field) {
    if (field.kind !== 'gamedate') return raw;
    return fmtStored(app.calendar,raw) || raw;
  }

  const used = $derived(new Set([...fields.keys()].filter(k => full.some(p => value(p,k)))));
  const automatic = $derived.by(()=>{
    if(sessions)return ['summary','date'];
    const columns=defaultColumns([...fields.values()],kind,used,width);
    return cast && used.has('location') ? ['location',...columns.filter(k=>k!=='location')].slice(0,columns.length) : columns;
  });
  const keys = $derived(Array.isArray(custom) ? custom.filter(k => fields.has(k)) : automatic);
  const columns = $derived([{key:'title', label:sessions?'Session':'Name', kind:'text'} as Field, ...keys.map(k => fields.get(k)!)]);
  const sorted = $derived(columns.some(c => c.key === sortKey) ? sortKey : cast ? 'location' : 'title');
  // Sessions start with the newest, until another order is picked.
  const dir = $derived(sorted === sortKey ? direction : sessions ? -1 : 1);
  const rows = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const matching = full.filter(p => !q || paths.get(p.id)?.toLowerCase().includes(q) || p.summary?.toLowerCase().includes(q) ||
      columns.some(f => display(value(p, f.key), f).toLowerCase().includes(q)));
    const numeric = fields.get(sorted)?.kind === 'number';
    const summary = (p: Page) => ({ title: p.title, date: app.pageById.get(p.id)?.date });
    if (sessions && sorted === 'title') return matching.sort((a,b) => newestFirst(summary(a), summary(b)) * -dir);
    return matching.sort((a,b) => compareValues(value(a,sorted), value(b,sorted), dir, numeric)
      || compareValues(a.title, b.title, 1));
  });
  function sort(key: string) {
    direction = sorted === key ? -dir : 1;
    sortKey = key;
  }
  function save(keys: string[] | null) {
    app.setSetting(setting, keys).catch(() => app.notify('Could not save the column selection.', 'error'));
  }
  function toggle(key: string) {
    const chosen = Array.isArray(custom) ? custom : keys;
    save(chosen.includes(key) ? chosen.filter(k => k !== key) : [...chosen, key]);
  }
</script>

<div class="ledger" bind:clientWidth={width}>
  <div class="bar">
    <label class="filter">
      <Icon name="search" size={15}/>
      <input type="search" aria-label="Filter table" placeholder={'Filter ' + (party ? 'party members' : type.plural.toLowerCase()) + '…'} bind:value={query}/>
    </label>
    <span class="total" aria-live="polite">{loading ? 'Loading…' : failed ? '' : query.trim() ? rows.length + ' of ' + pages.length : pages.length + (pages.length === 1 ? ' note' : ' notes')}</span>
    <button class="btn" aria-expanded={choosing} onclick={() => choosing = !choosing}>
      <Icon name="columns-2" size={15}/> Columns <Icon name="chevron-down" size={13}/>
    </button>
  </div>
  {#if choosing}
    <div class="options">
      <div class="legend">
        <strong>Visible columns</strong>
        <button disabled={!custom} onclick={() => save(null)}>Restore automatic</button>
      </div>
      <div class="choices">
        {#each fields.values() as f (f.key)}
          <label><input type="checkbox" checked={keys.includes(f.key)} onchange={() => toggle(f.key)}/>{f.label}</label>
        {/each}
      </div>
    </div>
  {/if}
  {#if failed}
    <div class="empty">Couldn’t load these notes. <button class="btn" onclick={() => retry++}>Try again</button></div>
  {:else if !loading}
    <div class="scroll" class:journal={sessions && !custom} class:wide={!!custom && keys.length > 0} style:--total-width={260 + 148 * keys.length + "px"}>
      <table aria-label={party ? 'Party' : type.plural}>
        <thead>
          <tr>
            {#each columns as f (f.key)}
              <th scope="col" aria-sort={sorted !== f.key ? undefined : dir === 1 ? 'ascending' : 'descending'}>
                <button onclick={() => sort(f.key)} title={'Sort by ' + f.label}>
                  <span>{f.label}</span>
                  {#if sorted === f.key}<span class:up={dir === 1}><Icon name="chevron-down" size={14}/></span>{/if}
                </button>
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each rows as p (p.id)}
            <tr onclick={e => app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
              <td>
                <button class="note" title={p.title} data-preview={p.id} onclick={e => {e.stopPropagation();app.openPage(p.id,e)}}>
                  {#if kind!=='lore'}
                    {#if p.banner}
                      <img src={app.asset(p.banner)} alt="" loading="lazy"/>
                    {:else}
                      <span class="mark"><Icon name={icons.get(p.subtype) || type.icon} size={17} stroke={1.6}/></span>
                    {/if}
                  {/if}
                  <span class="identity">
                    <strong>{p.title}</strong>
                    {#if p.summary && !keys.includes('summary')}<small title={p.summary}>{p.summary}</small>{/if}
                  </span>
                </button>
              </td>
              {#each keys as key (key)}
                {@const field = fields.get(key)!}
                {@const text = display(value(p,key),field)}
                {@const target = field.kind === 'link' && app.pageByTitle.get((cast && key==='location'?text.split(' › ').at(-1)!:text).toLowerCase())}
                <td title={text}>
                  {#if target}
                    <button class="reference" title={'Open ' + text + ' beside table'} data-preview={target.id}
                      onclick={e => {e.stopPropagation();app.openSplit(target.id)}}>{text}</button>
                  {:else if text}
                    <span class:kind={key === 'subtype'}>{text}</span>
                  {:else}
                    <span class="dash">—</span>
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
      {#if !rows.length}
        <div class="empty">No matching notes. <button class="btn" onclick={() => query = ''}>Clear filter</button></div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .ledger { container-type:inline-size; }
  .bar,.filter,.legend,.choices label,.note,th button { display:flex; align-items:center; gap:9px; }
  .bar { flex-wrap:wrap; margin-bottom:12px; gap:12px; }
  .filter { flex:1; min-width:130px; max-width:340px; color:var(--ink-2); background:var(--bg-raised);
    border:1px solid var(--line-strong); border-radius:var(--radius); padding:0 11px; }
  .filter:focus-within { border-color:var(--accent); }
  .filter input { min-width:0; flex:1; height:34px; color:var(--ink); background:transparent; border:0; outline:none; font-size:13px; }
  .total { margin-left:auto; color:var(--ink-2); font-size:12px; }
  .scroll,.options { border:1px solid var(--line-strong); border-radius:var(--radius); background:var(--bg-raised); box-shadow:var(--paper-shadow); }
  .options { padding:15px 18px; margin-bottom:14px; }
  .legend { justify-content:space-between; margin-bottom:10px; }
  .legend button { color:var(--accent); font-size:13px; }
  .legend button:disabled { opacity:.55; }
  .choices { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(160px,100%),1fr)); gap:6px 14px; max-height:28vh; overflow:auto; }
  .choices label { cursor:pointer; font-size:13px; min-height:25px; overflow-wrap:anywhere; }
  .choices input { accent-color:var(--accent); }
  .scroll { overflow:auto; max-height:66vh; }
  table { width:100%; border-collapse:separate; border-spacing:0; table-layout:fixed; color:var(--ink); font-size:13.5px; }
  th { position:sticky; top:0; z-index:2; background:var(--accent); color:var(--accent-ink); text-align:left; }
  th:first-child:not(:last-child) { width:clamp(224px,36cqw,435px); }
  .journal th:last-child { width:clamp(108px,17cqw,165px); }
  .journal .mark { display:none; }
  .journal td { padding-block:15px; }
  .journal td:nth-child(2) { line-height:1.55; }
  .journal td:last-child { font-variant-numeric:tabular-nums; color:var(--ink-2); }
  .wide table { min-width:var(--total-width); }
  .wide th:first-child:not(:last-child) { width:min(300px,52cqw); }
  th button { width:100%; min-height:40px; padding:8px 15px; font:600 12px/1.35 var(--font-ui); letter-spacing:.04em; text-align:left; color:inherit; overflow-wrap:anywhere; }
  th button:hover { background:color-mix(in srgb,currentColor 10%,transparent); }
  th button .up { transform:rotate(180deg); }
  td { padding:9px 15px; line-height:1.45; overflow-wrap:anywhere; background:var(--row); }
  tr { --row:var(--bg-raised); }
  tbody tr:nth-child(even) { --row:var(--stripe); }
  tbody tr:hover, tbody tr:focus-within { --row:color-mix(in srgb,var(--accent) 12%,var(--bg-raised)); cursor:pointer; }
  tr + tr td { border-top:1px solid var(--line); }
  td:first-child { position:sticky; left:0; z-index:1; }
  th:first-child { left:0; z-index:3; }
  .note { text-align:left; gap:12px; width:100%; color:var(--ink); }
  .identity { min-width:0; flex:1; }
  .identity strong { display:block; font:600 18px/1.22 var(--font-display); }
  .identity small { display:block; font:12px/1.5 var(--font-ui); color:var(--ink-2); white-space:nowrap; text-overflow:ellipsis; overflow:hidden; margin-top:2px; max-width:100%; }
  .mark,img { width:36px; height:36px; flex:none; object-fit:cover; border:1px solid var(--line); border-radius:50%; }
  .mark { display:grid; place-items:center; background:var(--bg-input); color:var(--accent); }
  .kind { font-weight:550; color:var(--ink-2); }
  .reference { text-align:left; color:var(--accent); text-decoration:underline; text-decoration-color:var(--line-strong); text-underline-offset:3px; }
  .reference:hover,.note:hover strong { color:var(--accent); text-decoration:underline; }
  .dash { color:var(--ink-3); }
  .empty { text-align:center; padding:24px; font-size:14px; }
  @container(max-width:700px) {
    td,th button { padding:10px; }
    .note { gap:8px; }
    .identity strong { font-size:16px; }
    th:first-child:not(:last-child) { width:min(53cqw,235px); }
  }
  @container(max-width:600px) {
    .journal thead { position:absolute; clip-path:inset(50%); width:1px; height:1px; overflow:hidden; }
    .journal tbody,.journal table { display:block; }
    .journal tbody tr { display:grid; grid-template-columns:1fr auto; padding:12px; gap:6px; background:var(--row); }
    .journal tbody tr+tr { border-top:1px solid var(--line); }
    .journal tbody tr td { border:0; padding:0; position:static; }
    .journal td:nth-child(2) { grid-column:1 / -1; grid-row:2; }
  }
  @container(max-width:450px) {
    .mark,img,.total { display:none; }
    .identity small { max-width:40cqw; }
  }
</style>

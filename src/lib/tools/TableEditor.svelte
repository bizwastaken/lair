<script lang="ts">
  import { tick, untrack } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import type { Source } from './rollTables';
  import { addTable, newRow, openTable, pastedRows, ranges, removeTable, sides, writeTable, type EditTable, type TableDoc } from './tableRows';

  // Edits a roll table one result at a time. Its Markdown stays one click away.
  let { body = $bindable(), source, row, catalog, busy, error, save, cancel, open }: {
    body:string; source?:Source; /** Result to start on. */ row?:number; catalog:Source[]; busy:boolean; error:string;
    save:()=>void; cancel:()=>void; open:(s:Source)=>void;
  } = $props();

  let doc = $state<TableDoc|null>(untrack(() => openTable(body)));
  let asText = $state(untrack(() => !doc)), at = $state(0), query = $state(''), stuck = $state(false);
  let undo = $state.raw<{ doc:TableDoc; at:number }>(), dragging = $state(-1), over = $state(-1);
  let list = $state<HTMLElement>(), link = $state('');
  /** Where the cursor was last, so a link to another table goes there. */
  let cursor = { row:-1,cell:0,at:0 };

  const table = $derived(doc?.tables[Math.min(at,doc.tables.length-1)]);
  const rolls = $derived(table ? ranges(table) : new Map<number,string>());
  const total = $derived(table ? sides(table) : 0);
  const shown = $derived.by(() => {
    const q=query.trim().toLowerCase();
    return (table?.rows ?? []).map((r,i)=>({ r,i })).filter(({ r })=>!q || r.cells.some(c=>c.toLowerCase().includes(q)));
  });
  const others = $derived.by(() => {
    const names=new Map<string,number>();
    for (const s of catalog) names.set(s.name.toLowerCase(),(names.get(s.name.toLowerCase()) ?? 0)+1);
    return catalog.filter(s=>s.key!==source?.key).map(s=>({ s,name:names.get(s.name.toLowerCase())===1 ? s.name : s.folder+'/'+s.name }));
  });
  /** Tables this one rolls on. Editing those is often what someone is after. */
  const uses = $derived.by(() => {
    const names=new Set([...body.matchAll(/\x60table:\s*([^\x60]+)\x60/gi)].map(m=>m[1].split('#')[0].trim().toLowerCase()));
    return others.filter(o=>names.has(o.s.name.toLowerCase()) || names.has((o.s.folder+'/'+o.s.name).toLowerCase())).map(o=>o.s);
  });

  const changed = () => { if (doc) body=writeTable(doc); };
  const keep = () => { undo={ doc:$state.snapshot(doc) as TableDoc,at }; };
  async function focus(i:number,cell=0,end=false) {
    await tick();
    const box=list?.querySelector<HTMLTextAreaElement>(`[data-row="${i}"][data-cell="${cell}"]`);
    box?.focus();
    box?.scrollIntoView({ block:'nearest' });
    if (box && end) box.setSelectionRange(box.value.length,box.value.length);
  }
  function add(t:EditTable,i=t.rows.length) {
    query='';
    t.rows.splice(i,0,newRow(t.labels.length));
    changed();
    void focus(i);
  }
  function remove(t:EditTable,i:number) {
    if (t.rows[i].cells.some(c=>c.trim())) keep();
    t.rows.splice(i,1);
    if (!t.rows.length) t.rows.push(newRow(t.labels.length));
    changed();
  }
  function move(t:EditTable,from:number,to:number) {
    if (from<0 || to<0 || to>=t.rows.length || from===to) return;
    t.rows.splice(to,0,...t.rows.splice(from,1));
    changed();
  }
  function keys(e:KeyboardEvent,t:EditTable,i:number,cell:number) {
    if (e.isComposing) return;
    const box=e.currentTarget as HTMLTextAreaElement;
    if (e.key==='Enter') { e.preventDefault(); if (e.ctrlKey || e.metaKey) save(); else add(t,i+1); }
    else if (e.key==='Backspace' && t.rows.length>1 && t.rows[i].cells.every(c=>!c)) { e.preventDefault(); remove(t,i); void focus(Math.max(0,i-1),cell,true); }
    else if (e.altKey && (e.key==='ArrowUp' || e.key==='ArrowDown') && !query.trim()) {
      e.preventDefault(); e.stopPropagation();
      const to=i+(e.key==='ArrowUp' ? -1 : 1);
      if (t.rows[to]) { move(t,i,to); void focus(to,cell); }
    } else if ((e.key==='ArrowUp' && box.selectionEnd===0) || (e.key==='ArrowDown' && box.selectionStart===box.value.length)) {
      const n=shown.findIndex(x=>x.i===i)+(e.key==='ArrowUp' ? -1 : 1);
      if (shown[n]) { e.preventDefault(); void focus(shown[n].i,cell); }
    }
  }
  /** A pasted list becomes one row for each line. */
  function paste(e:ClipboardEvent,t:EditTable,i:number) {
    const text=e.clipboardData?.getData('text/plain') ?? '';
    if (!text.trim().includes('\n')) return;
    e.preventDefault();
    keep(); query='';
    const rows=pastedRows(text,t.labels.length), empty=t.rows[i].cells.every(c=>!c.trim());
    t.rows.splice(empty ? i : i+1,empty ? 1 : 0,...rows);
    changed();
    void focus((empty ? i : i+1)+rows.length-1,0,true);
  }
  function chances(t:EditTable,on:boolean) {
    if (!on && t.rows.some(r=>r.weight!==1)) { keep(); for (const r of t.rows) r.weight=1; }
    t.ranged=on;
    changed();
  }
  function insert(name:string) {
    const t=table;
    link='';
    if (!t || !doc) return;
    query='';
    let r=t.rows[cursor.row], where=cursor.at;
    if (!r) { r=t.rows.at(-1)!; if (r.cells.some(c=>c.trim())) { t.rows.push(newRow(t.labels.length)); r=t.rows.at(-1)!; } cursor={ row:t.rows.length-1,cell:0,at:0 }; where=0; }
    const was=r.cells[cursor.cell], gap=/\S$/.test(was.slice(0,where)) ? ' ' : '';
    const text=gap+(doc.short ? `{${name}}` : `\x60table: ${name}\x60`);
    r.cells[cursor.cell]=was.slice(0,where)+text+was.slice(where);
    changed();
    const back={ ...cursor };
    void focus(back.row,back.cell).then(() => (list?.ownerDocument.activeElement as HTMLTextAreaElement|null)?.setSelectionRange?.(where+text.length,where+text.length));
  }
  function show(i:number) { at=i; query=''; cursor={ row:-1,cell:0,at:0 }; }
  function addList() {
    if (!doc) return;
    let n=doc.tables.length+1;
    while (doc.tables.some(t=>t.name.toLowerCase()==='list '+n)) n++;
    show(addTable(doc,'List '+n));
    changed();
  }
  function removeList() { if (doc) { keep(); removeTable(doc,at); show(Math.max(0,at-1)); changed(); } }
  function toggleText() {
    stuck=false; undo=undefined;
    if (!asText) { asText=true; return; }
    const next=openTable(body);
    if (next) { doc=next; at=Math.min(at,next.tables.length-1); asText=false; }
    else stuck=true;
  }
  /** Grow a box with its text where the browser can't do it alone. */
  function fit(box:HTMLTextAreaElement,_text:string) {
    if (CSS.supports('field-sizing','content')) return;
    const size=() => { box.style.height='0'; box.style.height=box.scrollHeight+2+'px'; };
    size();
    return { update:size };
  }

  $effect(() => untrack(() => {
    if (asText || !doc) return;
    let n=row ?? 0, i=0;
    while (doc.tables[i+1] && n>=doc.tables[i].rows.length) n-=doc.tables[i++].rows.length;
    at=i;
    if (row!==undefined || !source) void focus(n,0,true);
  }));
</script>

<div class="table-editor">
  {#if asText || !doc || !table}
    <small>One bullet per result. For weighted rolls, use a table with a dice column and keep its ranges continuous. <code>`table: Name`</code> rolls on another table.</small>
    <textarea class="text input" aria-label="Table contents" spellcheck="false" bind:value={body} disabled={busy}></textarea>
    {#if stuck}<p role="alert">These results can't be shown as rows. Check that each list has results and each dice range is complete.</p>{/if}
  {:else}
    {#if doc.tables.length>1}
      <div class="line">
        <label class="pick">List
          <select class="input" value={at} onchange={e=>show(Number(e.currentTarget.value))}>{#each doc.tables as t,i}<option value={i}>{t.name || 'Results'} ({t.rows.length})</option>{/each}</select></label>
        {#if table.heading>=0}<label class="pick">List name<input class="input" bind:value={table.name} oninput={changed}/></label>{/if}
        <button class="btn icon end" title="Delete this list" aria-label="Delete this list" onclick={removeList}><Icon name="trash-2" size={15}/></button>
      </div>
    {/if}
    <div class="line">
      {#if !table.several && source?.folder!=='Shops'}
        <label class="check"><input type="checkbox" checked={table.ranged} onchange={e=>chances(table,e.currentTarget.checked)}/>Make some results more likely</label>
      {/if}
      <span class="end"></span>
      {#if undo}<button class="link" onclick={()=>{ doc=undo!.doc; at=undo!.at; undo=undefined; changed(); }}>Undo</button>{/if}
      {#if table.rows.length>12}<input class="input find" type="search" placeholder="Find a result" aria-label="Find a result" bind:value={query}/>{/if}
    </div>
    <div class="rows" class:weighted={table.ranged} class:one={table.labels.length===1} bind:this={list} style:--cells={table.labels.length}>
      {#if table.ranged || table.labels.length>1}
        <div class="row head"><span></span><span>Roll</span>
          {#if table.ranged && !table.several}<span title="How many numbers on the die give this result">Chance</span>{/if}
          <div class="cells">{#each table.labels as l}<span>{l}</span>{/each}</div><span></span></div>
      {/if}
      {#each shown as { r,i } (r.id)}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="row" class:lifted={dragging===i} class:over={over===i && dragging!==i}
          ondragover={e=>{ if (dragging>=0) { e.preventDefault(); over=i; } }} ondrop={e=>{ e.preventDefault(); move(table,dragging,i); dragging=over=-1; }}>
          <span class="grip" title={query.trim() ? undefined : 'Drag to move'} draggable={!query.trim()}
            ondragstart={e=>{ dragging=i; e.dataTransfer?.setData('text/plain',r.cells[0]); }} ondragend={()=>dragging=over=-1}><Icon name="grip-vertical" size={14}/></span>
          {#if table.several}<input class="input" aria-label={'Roll for result '+(i+1)} bind:value={r.range} oninput={changed}/>
          {:else}<b>{rolls.get(r.id) ?? ''}</b>
            {#if table.ranged}<input class="input" type="number" min="1" max="1000" aria-label={'Chance of result '+(i+1)} title={total ? r.weight+' in '+total : undefined} bind:value={r.weight} oninput={changed}/>{/if}
          {/if}
          <div class="cells">{#each r.cells as _,c}
            <textarea class="input" rows="1" data-row={i} data-cell={c} aria-label={(table.labels.length>1 ? table.labels[c]+', result ' : 'Result ')+(i+1)} placeholder={source?.folder==='Shops' ? 'Rope · 1 gp · 5' : 'Type a result'} disabled={busy}
              bind:value={r.cells[c]} use:fit={r.cells[c]} oninput={changed} onkeydown={e=>keys(e,table,i,c)} onpaste={e=>paste(e,table,i)}
              onblur={e=>cursor={ row:i,cell:c,at:e.currentTarget.selectionStart }}></textarea>
          {/each}</div>
          <button class="btn icon ghost" title="Remove this result" aria-label={'Remove result '+(i+1)} onclick={()=>remove(table,i)}><Icon name="x" size={15}/></button>
        </div>
      {:else}<p>No matches.</p>{/each}
    </div>
    <div class="line">
      <button class="btn" onclick={()=>add(table)}><Icon name="plus" size={14}/>Add a result</button>
      <input class="input roll-on" list="other-tables" placeholder="Insert a roll on another table" aria-label="Insert a roll on another table" bind:value={link}
        oninput={()=>{ const o=others.find(x=>x.name===link); if (o) insert(o.name); }}/>
      <datalist id="other-tables">{#each others as o (o.s.key)}<option value={o.name}>{o.s.folder}</option>{/each}</datalist>
      {#if doc.tables.length>1 || source?.folder!=='Shops'}<button class="link end" onclick={addList}>Add another list</button>{/if}
    </div>
    <small>Press Enter for a new result, or paste a list to add every line.{#if doc.short && uses.length}{' '}Names in {'{ }'} are rolled on another table.{/if}</small>
  {/if}
  {#if uses.length}
    <div class="line uses"><span>Edit a table this rolls on:</span>{#each uses as s (s.key)}<button class="link" disabled={busy} title="Saves your changes, then opens it" onclick={()=>open(s)}>{s.name}</button>{/each}</div>
  {/if}
  {#if error}<p role="alert">{error}</p>{/if}
  <div class="line foot">
    <button class="btn primary" disabled={busy} onclick={save}>Save</button><button class="btn" disabled={busy} onclick={cancel}>Cancel</button>
    <button class="link end" onclick={toggleText}>{asText ? 'Edit as rows' : 'Edit as text'}</button>
  </div>
</div>

<style>
  .table-editor { display:flex; flex:1; flex-direction:column; gap:10px; min-height:0; }
  .line { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; }
  .end { margin-left:auto; }
  .pick { display:flex; align-items:center; gap:8px; font-size:13px; font-weight:550; }
  .pick .input { width:auto; min-width:0; max-width:220px; font-weight:400; }
  .check { display:flex; align-items:center; gap:7px; font-size:13px; }
  .check input { margin:0; accent-color:var(--accent); }
  .find { width:180px; }
  .roll-on { flex:0 1 250px; min-width:0; }
  .rows { flex:0 1 auto; min-height:40px; overflow:auto; overscroll-behavior:contain; }
  .row { display:grid; grid-template-columns:18px 38px minmax(0,1fr) 32px; align-items:start; gap:6px; padding:2px 0; border-top:2px solid transparent; }
  .weighted .row { grid-template-columns:18px 58px 66px minmax(0,1fr) 32px; }
  .rows:not(.weighted) .row:has(> input) { grid-template-columns:18px 66px minmax(0,1fr) 32px; }
  .head { position:sticky; top:0; z-index:1; background:var(--bg-note); color:var(--ink-2); font-size:12px; }
  .cells { display:grid; grid-template-columns:repeat(var(--cells),minmax(0,1fr)); gap:6px; }
  .row b { padding-top:7px; font-weight:550; color:var(--accent); font-variant-numeric:tabular-nums; text-align:right; padding-right:4px; }
  .row .input { width:100%; min-width:0; min-height:34px; padding:6px 9px; font:14px/1.45 var(--font-ui); }
  .row textarea { field-sizing:content; resize:none; overflow:hidden; }
  .grip { display:grid; place-items:center; height:34px; color:var(--ink-3); cursor:grab; }
  .lifted { opacity:.45; }
  .over { border-top-color:var(--accent); }
  .text { flex:1; min-height:220px; padding:14px; font:14px/1.65 monospace; resize:none; white-space:pre-wrap; }
  .foot { padding-top:10px; border-top:1px solid var(--line); }
  .uses { gap:4px 12px; max-height:76px; overflow:auto; font-size:13px; color:var(--ink-2); }
  small { font-size:13px; color:var(--ink-2); }
  p { margin:0; color:var(--ink-2); }
  p[role=alert] { color:var(--danger); }
  .link { font-size:13px; font-weight:500; color:var(--accent); }
  .link:hover { text-decoration:underline; text-underline-offset:3px; }
</style>

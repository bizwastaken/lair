<script lang="ts">
  // The Timeline to read from top to bottom, with ages as chapters.
  import { app } from '../store.svelte';
  import { absDay, fmtLong, fmtSpan, yearLabel, type GDate } from '../calendar';
  import { pageMenu, showMenu } from '../contextmenu.svelte';
  import Icon from '../components/Icon.svelte';
  import { comingUp, fmtDayMonth, type Entry, type Era } from './timeline';

  let { items, eras, yearly = true, onday }: { items: Entry[]; eras: Era[]; yearly?: boolean; onday: (d: GDate) => void } = $props();
  let list = $state<HTMLDivElement>();
  const cal = $derived(app.calendar);
  const today = $derived(absDay(cal, app.today));
  const soon = $derived(yearly ? comingUp(cal, app.yearly, app.today, 5) : []);

  type Row = { kind: 'era'; era: Era } | { kind: 'today' } | { kind: 'gap'; text: string; id: string } | { kind: 'entry'; it: Entry; year: boolean };
  const rows = $derived.by(() => {
    const out: Row[] = [];
    const all = [...eras.map((era) => ({ s: era.s, era, it: undefined })), ...items.map((it) => ({ s: it.s, it, era: undefined }))].sort((a, b) => a.s - b.s || Number(!a.era) - Number(!b.era));
    let said = false, year: number | undefined, last: number | undefined;
    for (const r of all) {
      if (!said && r.s >= today) { out.push({ kind: 'today' }); said = true; year = undefined; last = undefined; }
      if (r.era) { out.push({ kind: 'era', era: r.era }); year = undefined; last = undefined; continue; }
      const quiet = last === undefined ? 0 : r.it!.start.year - last;
      if (quiet >= 25) out.push({ kind: 'gap', text: `${quiet.toLocaleString('en')} years pass`, id: r.it!.page.id });
      out.push({ kind: 'entry', it: r.it!, year: r.it!.start.year !== year });
      year = r.it!.start.year;
      last = Math.max(last ?? -Infinity, (r.it!.end ?? r.it!.start).year);
    }
    if (!said) out.push({ kind: 'today' });
    return out;
  });
  // Ages make the best places to jump to; without any, use centuries.
  const jumps = $derived.by(() => {
    if (eras.length > 1) return eras.map((e) => ({ id: 'era-' + e.page.id, name: e.page.title }));
    const seen = new Map<number, string>();
    for (const i of items) { const c = Math.floor(i.start.year / 100) * 100; if (!seen.has(c)) seen.set(c, i.page.id); }
    return seen.size > 1 ? [...seen].map(([c, id]) => ({ id: 'at-' + id, name: `${yearLabel(cal, c)} on` })) : [];
  });
  const go = (id: string, block: ScrollLogicalPosition = 'start') => list?.querySelector(`[data-at="${id}"]`)?.scrollIntoView({ block });
  export function goToday() { go('today', 'center'); }
</script>

<div class="wrap">
  {#if jumps.length}
    <nav aria-label="Jump to">
      {#each jumps as j (j.id)}<button onclick={() => go(j.id)}>{j.name}</button>{/each}
      <button class="now" onclick={goToday}>Today</button>
    </nav>
  {/if}
  <div class="chronicle" bind:this={list}>
    {#each rows as r (r.kind === 'era' ? r.era.page.id : r.kind === 'entry' ? r.it.page.id : r.kind === 'gap' ? 'gap' + r.id : 'today')}
      {#if r.kind === 'era'}
        <button class="era" data-at={'era-' + r.era.page.id} data-preview={r.era.page.id} onclick={(e) => app.openPage(r.era.page.id, e)} oncontextmenu={(e) => showMenu(e, pageMenu(r.era.page.id))}>
          <strong>{r.era.page.title}</strong>
          <small>{r.era.open ? `From ${yearLabel(cal, r.era.start.year)}` : `${yearLabel(cal, r.era.start.year)} to ${yearLabel(cal, r.era.end!.year)}, ${fmtSpan(cal, r.era.start, r.era.end!)}`}</small>
          {#if r.era.page.summary}<span>{r.era.page.summary}</span>{/if}
        </button>
      {:else if r.kind === 'gap'}
        <div class="gap"><span>{r.text}</span></div>
      {:else if r.kind === 'today'}
        <div class="present" data-at="today">Today, {fmtLong(cal, app.today)}</div>
        {#if soon.length}
          <div class="soon">
            <h3>Coming up, as every year</h3>
            {#each soon as s (s.page.id)}
              <button data-preview={s.page.id} onclick={(e) => app.openPage(s.page.id, e)} oncontextmenu={(e) => showMenu(e, pageMenu(s.page.id))}>
                <span>{s.page.title}</span>
                <small>{fmtDayMonth(cal, s.start)}{s.end ? ` to ${s.end.day}` : ''}, {s.s <= today ? 'now' : s.days === 1 ? 'tomorrow' : `in ${s.days} days`}</small>
              </button>
            {/each}
          </div>
        {/if}
      {:else}
        {@const it = r.it}{@const t = app.typeById.get(it.page.type_id)}
        <div class="entry" class:year={r.year} data-at={'at-' + it.page.id} style:--tone={t?.color || 'var(--accent)'}>
          <button class="when" title="Show in calendar" onclick={() => onday(it.start)}>
            {#if r.year}<b>{yearLabel(cal, it.start.year)}</b>{/if}
            {fmtDayMonth(cal, it.start)}
          </button>
          <span class="seal"><Icon name={t?.icon || 'scroll-text'} size={14} /></span>
          <button class="record" data-preview={it.page.id} onclick={(e) => app.openPage(it.page.id, e)} oncontextmenu={(e) => showMenu(e, pageMenu(it.page.id))}>
            <strong>{it.page.title}</strong>
            <small>{it.page.subtype || t?.name || 'Page'}{#if it.end && it.e > it.s}, {fmtSpan(cal, it.start, it.end)}, until {it.end.year === it.start.year ? fmtDayMonth(cal, it.end) : yearLabel(cal, it.end.year)}{/if}{#if it.s <= today && it.e >= today}, {it.e === it.s ? 'today' : 'still going'}{/if}</small>
            {#if it.page.summary}<span>{it.page.summary}</span>{/if}
          </button>
        </div>
      {/if}
    {/each}
  </div>
</div>

<style>
  .wrap{flex:1;min-height:0;display:flex;gap:18px}
  nav{flex:none;width:170px;overflow:auto;display:flex;flex-direction:column;border-right:1px solid var(--line)}
  nav button{padding:5px 10px 5px 4px;text-align:left;font:500 15px/1.25 var(--font-display);color:var(--ink-2)}
  nav button:hover,nav .now{color:var(--accent)}
  .chronicle{flex:1;overflow:auto;min-height:0;padding:0 max(8px,calc(50% - 400px)) 40px 0;--date:120px}
  .era{display:block;width:100%;margin:20px 0 8px;padding:10px 16px;text-align:left;color:var(--ink);background:color-mix(in srgb,var(--brass) 18%,var(--bg-raised));border:1px solid color-mix(in srgb,var(--brass) 60%,transparent);border-left:4px solid var(--brass)}
  .era:first-child{margin-top:0}
  .era:hover{border-color:var(--accent)}
  .era strong{font:600 25px/1.15 var(--font-display);color:var(--accent);margin-right:12px}
  .era span{display:block;margin-top:4px;font-size:13px;color:var(--ink-2)}
  small{font-size:12px;color:var(--ink-2)}
  .gap{margin-left:var(--date);padding:3px 0 3px 58px;position:relative;font:italic 14px var(--font-display);color:var(--ink-3)}
  .gap::before{content:'';position:absolute;left:24px;top:0;bottom:0;border-left:2px dotted var(--line-strong)}
  .present{display:flex;align-items:center;gap:12px;color:var(--accent);font-size:13px;font-weight:600;margin:14px 0}
  .present::before,.present::after{content:'';height:1px;background:var(--accent);flex:1}
  .soon{margin:0 0 14px var(--date);padding:0 0 0 50px}
  .soon h3{margin:0 0 4px;font:600 16px var(--font-display);color:var(--ink)}
  .soon button{display:flex;justify-content:space-between;gap:12px;width:100%;padding:4px 0;text-align:left;font-size:13.5px;color:var(--ink);border-bottom:1px solid var(--line)}
  .soon button:hover{color:var(--accent)}
  .entry{display:grid;grid-template-columns:var(--date) 50px minmax(0,1fr);align-items:center;position:relative;padding:3px 0}
  .entry::before{content:'';position:absolute;left:calc(var(--date) + 24px);top:0;bottom:0;border-left:2px solid var(--line-strong)}
  .entry.year{padding-top:9px}
  .when{color:var(--ink-2);text-align:right;font:500 14px/1.2 var(--font-display)}
  .when b{display:block;font-size:19px;font-weight:600;color:var(--accent)}
  .when:hover{color:var(--accent)}
  .seal{position:relative;display:grid;place-items:center;justify-self:center;width:28px;height:28px;border-radius:50%;border:2px solid var(--tone);background:var(--bg-note);color:var(--ink)}
  .record{background:var(--bg-raised);padding:7px 14px;text-align:left;border:1px solid var(--line);border-left:3px solid var(--tone);color:var(--ink);overflow-wrap:anywhere}
  .record:hover{border-color:var(--accent)}
  .record strong{font:600 17px/1.2 var(--font-display);margin-right:10px}
  .record span{display:-webkit-box;line-clamp:2;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;color:var(--ink-2);margin-top:2px}
  @media(max-width:1100px){nav{display:none}.chronicle{--date:104px}}
</style>

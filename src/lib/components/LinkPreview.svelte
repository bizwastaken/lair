<script lang="ts">
  import { onDestroy } from 'svelte';
  import { app } from '../store.svelte';
  import { allFields, hasValue } from '../props/fields';
  import { referenceRows } from '../props/reference';
  import { linkTitle, WIKILINK } from '../links';
  import { cardTypeIds } from '../seed';
  import { fmtLong, parseDate, validDate } from '../calendar';
  import type { PageSummary } from '../types';

  type Preview = {
    page:PageSummary; text:string; kind:string; date:string;
    facts:{label:string;value:string}[]; x:number; y:number;
  };
  let preview = $state<Preview>();
  let active: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout>;
  let revision=0;
  const ids=$derived(cardTypeIds(app.types));
  function hide() {
    revision++;
    clearTimeout(timer);
    active = null;
    preview = undefined;
  }
  onDestroy(hide);

  function hover(e: MouseEvent) {
    const link = (e.target as Element)?.closest<HTMLElement>('[data-title], [data-preview]');
    if (link === active) return;
    hide();
    if (!link||!app.moduleOn('previews')) return;
    const p = link.dataset.preview ? app.pageById.get(link.dataset.preview) : app.pageByTitle.get(link.dataset.title?.toLowerCase() ?? '');
    if (!p) return;
    active = link;
    const request=revision;
    const world=app.worldPath;
    timer = setTimeout(async () => {
      if(world!==app.worldPath||!link.isConnected)return;
      const note=await app.readNote(p.id).catch(()=>null);
      if (request!==revision || !link.isConnected || world!==app.worldPath) return;
      const type=app.typeById.get(p.type_id);
      const key=[...ids].find(([,id])=>id===p.type_id)?.[0]??p.type_id;
      const fields=note ? allFields(note,type).filter(f=>hasValue(note.props[f.key])) : [];
      const facts=referenceRows(fields,key).slice(0,3).map(f=>({
        label:f.label,value:linkTitle(String(note?.props[f.key]))
      }));
      const date=parseDate(p.date);
      const excerpt=(note?.body??'').replace(/%%[\s\S]*?(?:%%|$)/g,'')
        .replace(/^\s*([~]{3,}|[\x60]{3,})[^\n]*\n[\s\S]*?^\s*\1\s*$/gm,'')
        .split(/\r?\n/).map(s=>s.trim()).find(s=>s && !/^(?:#|>|!\[|---|[-*]\s*\[|[-*]$)/.test(s));
      const text=(p.summary||excerpt||'').replace(WIKILINK,(_,title,alias)=>alias||title)
        .replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\*\*|__|\x60/g,'').slice(0,300);
      preview={page:p,kind:p.subtype||type?.name||'Note',facts,text,
        date:validDate(app.calendar,date)?fmtLong(app.calendar,date):'',
        x:Math.max(8,Math.min(e.clientX,innerWidth-360)),y:e.clientY};
    }, app.prefs.previewDelay);
  }
</script>

<svelte:window onmouseover={hover} onmouseout={e=>{if(!e.relatedTarget)hide()}} onblur={hide} onclick={hide} onkeydown={hide} onwheel={hide} onresize={hide}/>
{#if preview}
  <aside role="tooltip" style:left={preview.x+'px'} style:top={preview.y<=innerHeight/2?preview.y+18+'px':undefined}
    style:bottom={preview.y>innerHeight/2?innerHeight-preview.y+12+'px':undefined}>
    <header>
      {#if preview.page.banner}<img src={app.asset(preview.page.banner)} alt=""/>{/if}
      <div>
        <small>{preview.kind}{#if preview.date} · {preview.date}{/if}</small>
        <strong>{preview.page.title}</strong>
      </div>
    </header>
    {#if preview.text}<p>{preview.text}</p>{/if}
    {#if preview.facts.length}
      <dl>
        {#each preview.facts as f}
          <dt>{f.label}</dt><dd>{f.value}</dd>
        {/each}
      </dl>
    {/if}
  </aside>
{/if}
<style>
  aside{position:fixed;z-index:200;width:min(350px,calc(100vw - 16px));pointer-events:none;max-height:calc(50vh - 25px);overflow:hidden;padding:15px 17px;background:var(--bg-raised);color:var(--ink);border:1px solid var(--line-strong);border-top:3px solid var(--accent);border-radius:var(--radius);box-shadow:var(--shadow);overflow-wrap:anywhere;font:13px/1.45 var(--font-ui)}
  header{display:flex;gap:12px;align-items:center}
  img{width:54px;height:62px;object-fit:cover;border:1px solid var(--line-strong)}
  small{color:var(--accent);text-transform:uppercase;letter-spacing:.08em;font-size:10px;font-weight:650}
  strong{font:600 21px/1.2 var(--font-display);margin-top:2px}
  strong,p{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden}
  p{margin:9px 0 0;color:var(--ink-2);-webkit-line-clamp:3;line-clamp:3}
  dl{display:grid;grid-template-columns:34% minmax(0,1fr);gap:5px 12px;border-top:1px solid var(--line);margin:12px 0 0;padding-top:10px;font-size:12px}
  dt,dd{margin:0;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
  dt{color:var(--ink-2);font-weight:600}
</style>

<script lang="ts">
  import {showTool,toolOn} from '../toolkit.svelte';
  import {moduleForView} from '../modules/core';
  import {community} from '../modules/community.svelte';
  import {SETTINGS_TABS} from '../settings/tabs';
  // Ctrl/Cmd+K: jump to any page, search all text, or create something new.
  import {tick} from 'svelte';
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { SearchHit } from '../types';
  import Icon from './Icon.svelte';
  import {compendium, type Entry} from '../tools/compendium.svelte';
  import {sourceName} from '../tools/referenceFormat';
  import {newest} from '../tools/compendiumFilter';
  import {drawer} from '../tools/reference.svelte';

  import {peopleFeed} from '../peopleFeed.svelte';
  import {findPeople,describePerson} from '../people';

  const feed = peopleFeed();
  const persons = $derived(new Map(feed.people.map(p => [p.page.id, p])));
  let q = $state('');
  let index = $state(0);
  let hits = $state<SearchHit[]>([]);
  let input: HTMLInputElement | undefined = $state();
  const itemsOn = $derived(toolOn('Compendium') || toolOn('Item Search'));
  const spellsOn = $derived(toolOn('Compendium') || toolOn('Spell Search'));

  $effect(() => {
    if (q.trim() && (itemsOn || spellsOn)) void compendium.load();
  });

  function referenceRows(query: string, kinds: string[], group: string, icon: string): Item[] {
    return newest(compendium.search(query,kinds,48)).slice(0,6).map((entry:Entry) => ({
      group, icon, key:'reference:'+entry.slug, label:entry.name, hint:sourceName(entry),
      run:() => {
        app.paletteOpen=false;
        drawer.showEntry(entry);
      }
    }));
  }

  $effect(() => {
    input?.focus();
  });

  $effect(() => {
    const query = q;
    hits=[];
    if (!query.trim())return;
    let active = true;
    const t = setTimeout(async () => {
      const results = await api.search(query, 8);
      if (active) hits = results;
    }, 90);
    return () => { active = false; clearTimeout(t); };
  });

  type Item = { group:string;page?:string;key: string; icon: string; color?: string; label: string; hint: string; html?: string; run: () => void };

  const items = $derived.by<Item[]>(() => {
    const s = q.trim().toLowerCase();
    const titled = (s ? app.pages.filter((p) => p.title.toLowerCase().includes(s)) : app.visited.length ? app.visited : app.recent).slice(0, 7);
    const seen = new Set(titled.map((p) => p.id));
    const out: Item[] = titled.map((p) => {
      const t = app.typeById.get(p.type_id);
      return { group:s?'Notes':'Recent notes',page:p.id,key:p.id, icon: t?.icon ?? 'file-text', color: t?.color, label: p.title, hint:persons.has(p.id) ? describePerson(persons.get(p.id)!) : p.subtype || t?.name || '', run: () => app.go({ name: 'page', id: p.id }) };
    });
    // Someone whose name you've forgotten: match their role, place or faction instead.
    for (const p of s ? findPeople(feed.people, s).filter(p => !p.page.title.toLowerCase().includes(s)).slice(0, 6) : []) {
      seen.add(p.page.id);
      const t = app.typeById.get(p.page.type_id);
      out.push({group:'People',page:p.page.id,key:p.page.id,icon:t?.icon ?? 'user-round',color:t?.color,label:p.page.title,hint:describePerson(p),run:() => app.go({name:'page',id:p.page.id})});
    }
    if (s && itemsOn) out.push(...referenceRows(s,['item','weapon','armor'],'Items','gem'));
    if (s && spellsOn) out.push(...referenceRows(s,['spell'],'Spells','wand-sparkles'));
    for (const h of hits) {
      if (seen.has(h.id)) continue;
      const t = app.typeById.get(h.type_id);
      out.push({group:'In the text',page:h.id,key:'fts' + h.id, icon: t?.icon ?? 'file-text', color: t?.color, label: h.title, hint: 'Text match', html: h.snippet, run: () => app.go({ name: 'page', id: h.id }) });
    }
    const title = q.trim();
    const exact = app.pageByTitle.has(s);
    // Typing a new name offers to create it; typing a type name offers that type.
    const creatable = app.types.filter((t) => !s || t.name.toLowerCase().includes(s) || t.plural.toLowerCase().includes(s));
    const createTypes = creatable.length ? creatable : exact ? [] : app.types.slice(0, 4);
    const actions:Item[]=[];
    for (const t of s?createTypes:[]) {
      {
        actions.push({ group:'Create',key: 'new' + t.id, icon: 'plus', color: t.color, label: creatable.length || !title ? `New ${t.name}` : `New ${t.name}: “${title}”`, hint: 'Create', run: () => app.chooseNote(t.id, {title:creatable.length ? '' : title}) });
      }
    }
    const viewOn=(view:string)=>{const m=moduleForView(view);return !m||app.moduleOn(m.id)};
    // The third entry names the tool or screen, so switched-off modules stay out of search.
    const nav: [string, string, () => void, string?][] = [
      ['Dashboard · Home', 'house', () => app.go({ name: 'home' })],
      ['Open Threads','message-square',()=>app.go({name:'home',desk:'threads'})],
      ['Notepad','feather',()=>app.go({name:'notepad'}),'notepad'],
      ['Free board', 'layout-dashboard', () => app.go({name:'home',board:true})],
      ...(api.backend==='sqlite'?[['Campaign library','library',()=>app.closeWorld()] as [string,string,()=>void]]:[]),
      ['Customise sidebar', 'sliders-horizontal', () => app.go({name:'sidebar'})],
      ['Create note', 'plus', () => app.quickCreate()],
      ['Canvas · Boards', 'shapes', () => app.go({name:'boards'}),'boards'],
      ['Relation tree','git-fork',()=>app.go({name:'graph',tab:'relations'}),'graph'],
      ['Templates', 'layers', () => app.openGallery(),'Templates'],
      ['Timeline', 'chart-gantt', () => app.go({ name: 'timeline' }),'timeline'],
      ['Cartography', 'map', () => app.go({ name: 'maps' }),'maps'],
      ['Relationship graph', 'network', () => app.go({ name: 'graph', tab: 'all' }),'graph'],
      ['Sidekick', 'feather', () => showTool('Sidekick'),'Sidekick'],
      ['Customise Sidekick', 'sliders-horizontal', () => showTool('Customise Sidekick'),'Customise Sidekick'],
      ['Roll tables', 'list-ordered', () => showTool('Roll Tables'),'Roll Tables'],
      ['Creature Pane','skull',()=>showTool('Creatures'),'Creatures'],
      ['Currency','coins',()=>showTool('Currency'),'Currency'],
      ['Encounter Builder','layers',()=>showTool('Encounter Builder'),'Encounter Builder'],
      ['Shops','store',()=>showTool('Shops'),'Shops'],
      ['Item Builder','gem',()=>showTool('Item Builder'),'Item Builder'],
      ['Spell Builder','wand-sparkles',()=>showTool('Spell Builder'),'Spell Builder'],
      ['Statblock Builder','scroll-text',()=>showTool('Statblock Builder'),'Statblock Builder'],
      ['Compendium','book-open',()=>showTool('Compendium'),'Compendium'],
      ['Party Inventory','box',()=>showTool('Party Inventory'),'Party Inventory'],
      ['Spell Search','wand-sparkles',()=>showTool('Spell Search'),'Spell Search'],
      ['Item Search','gem',()=>showTool('Item Search'),'Item Search'],
      ['Travel','compass',()=>showTool('Travel'),'Travel'],
      ['Rules','scale',()=>showTool('Rules'),'Rules'],
      ['Dice','dices',()=>showTool('Dice'),'Dice'],
      ['VTT', 'swords', () => app.go({ name: 'table' }),'table'],
      ['Settings', 'settings', () => app.go({ name: 'settings' })],
      ...SETTINGS_TABS.map(t=>['Settings · '+t.label,t.icon,()=>app.go({name:'settings',tab:t.id})] as [string,string,()=>void]),
      ...community.commands().map(c=>[`${c.module}: ${c.name}`,c.icon,c.run] as [string,string,()=>void]),
    ];
    for(const [label,icon,run,where] of nav){
      if(where&&(!toolOn(where)||!viewOn(where)))continue;
      if(s?!(label+(label==='Cartography'?' maps atlas':label==='VTT'?' battle table':'')).toLowerCase().includes(s):!['Create note','Notepad','Cartography','Timeline','VTT'].includes(label))continue;
      out.push({group:'Shortcuts',key:'nav'+label,icon,label,hint:'',run:()=>{app.paletteOpen=false;run()}});
    }
    return [...out,...actions];
  });
  let results:HTMLDivElement;
  function reveal(){
    void tick().then(()=>results?.querySelector('.on')?.scrollIntoView({block:'nearest'}));
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') (index = Math.max(0, Math.min(index + 1, items.length - 1))), e.preventDefault();
    else if (e.key === 'ArrowUp') (index = Math.max(index - 1, 0)), e.preventDefault();
    else if (e.key === 'Enter') {
      const item = items[index];
      if (item && e.shiftKey && item.page) {
        app.openSplit(item.page);
        app.paletteOpen = false;
      } else item?.run();
    }
    else if (e.key === 'Escape') app.paletteOpen = false;
    if(e.key==='ArrowDown'||e.key==='ArrowUp')reveal();
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" onclick={() => (app.paletteOpen = false)}>
  <div class="palette" onclick={(e) => e.stopPropagation()}>
    <div class="search">
      <Icon name="search" size={17} />
      <input bind:this={input} bind:value={q} aria-label="Search your world" oninput={() => {index=0;results.scrollTop=0}} onkeydown={key} placeholder="Search notes, items, spells and commands…" />
      <kbd>Esc</kbd>
    </div>
    <div class="results" bind:this={results}>
      {#each items as it, i (it.key)}
        {#if items[i-1]?.group!==it.group}<div class="group">{it.group}</div>{/if}
        <button class="row" class:on={i === index} onmousemove={() => (index = i)} onclick={it.run}>
          <span class="ic" style:color={it.color}><Icon name={it.icon} size={15} /></span>
          <span class="result-copy">
            <span class="lbl">{it.label}</span>
            {#if it.html}<span class="snip">{@html it.html}</span>{/if}
          </span>
          <span class="hint">{it.hint}</span>
        </button>
      {/each}
    </div>
    <footer><kbd>↑ ↓</kbd> Navigate <kbd>Enter</kbd> Open <kbd>Shift + Enter</kbd> Open beside</footer>
  </div>
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: rgba(0, 0, 0, 0.35);
    display: flex;
    justify-content: center;
    align-items:flex-start;padding-top:12vh;
  }
  .palette {
    width: min(640px, 92vw);
    max-height:76vh;border:1px solid var(--line-strong);border-top:3px solid var(--accent);border-radius:var(--radius);
    display: flex;
    flex-direction: column;
    background:var(--bg-raised);
    box-shadow: 0 40px 100px -30px rgba(0, 0, 0, 0.9);
    overflow: hidden;
    animation: pop 0.1s ease-out;
  }
  @keyframes pop {
    from {
      transform: translateY(-4px) scale(0.985);
      opacity: 0.5;
    }
  }
  .search {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 16px;
    min-height:60px;background:var(--bg-input);
    border-bottom: 1px solid var(--line);
    color: var(--ink-3);
  }
  .search input {
    flex: 1;
    background: none;
    border: 0;
    outline: none;
    font-size: 16px;
    color: var(--ink);
  }
  .results {
    overflow-y: auto;
    padding:0 12px 12px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 11px;
    width: 100%;
    padding: 8px 10px;
    border-radius:var(--radius-sm);color:var(--ink);
    text-align: left;
  }
  .row.on {
    background:var(--bg-embed);box-shadow:inset 3px 0 var(--accent);
  }
  .ic {
    display: grid;
    color: var(--ink-3);
  }
  .group{display:flex;align-items:center;gap:12px;margin:16px 10px 6px;text-transform:uppercase;font:650 10px var(--font-ui);letter-spacing:.13em;color:var(--accent)}
  .group::after{content:'';flex:1;height:1px;background:var(--line)}
  .search input::placeholder{color:var(--ink-3)}
  footer{display:flex;align-items:center;gap:8px;border-top:1px solid var(--line);padding:10px 15px;font-size:12px;color:var(--ink-2)}
  footer kbd:not(:first-child){margin-left:10px}
  :global(.light) .ic{color:var(--accent)!important}
  .result-copy {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .lbl {
    font-size:14px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;
  }
  .snip {
    font-size: 12px;
    color: var(--ink-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .snip :global(mark) {
    background: color-mix(in srgb, var(--accent) 30%, transparent);
    color: var(--ink);
    border-radius: 2px;
  }
  .hint {
    font-size: 11.5px;
    color: var(--ink-2);
  }
</style>

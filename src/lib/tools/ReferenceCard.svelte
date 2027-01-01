<script lang="ts">
  import {openBuilder} from '../toolkit.svelte';
  import {app} from '../store.svelte';
  import {render} from '../markdown';
  import Icon from '../components/Icon.svelte';
  import CreatureActions from './CreatureActions.svelte';
  import SpellSigil from './SpellSigil.svelte';
  import ItemSigil from './ItemSigil.svelte';
  import {pictured} from './itemIcons';
  import Statblock from './Statblock.svelte';
  import {referenceType,referenceFacts,sourceName,words} from './referenceFormat';
  import {compendium,type Entry} from './compendium.svelte';
  import {drawer} from './reference.svelte';
  import {library} from './library.svelte';
  import {roll,variant,natural} from './dice';
  import {showMenu} from '../contextmenu.svelte';
  let {entry,preview=false,close,npc}:{entry:Entry;npc?:string;preview?:boolean;close?:()=>void}=$props();
  const d=$derived(entry.data);
  const rule=$derived(entry.kind==='rule');
  const marked=$derived(entry.kind==='spell'||pictured(entry));
  const ruleNamed=(title:string)=>library.rules.find(r=>r.name.toLowerCase()===title.toLowerCase());
  const facts=$derived(referenceFacts(entry));
  const body=$derived.by(()=>{
    const extra=words(d.at_higher_levels);
    const text=words(d.description)+(extra?'\n\n**At Higher Levels.** '+extra:'');
    return text?render(text,{resolve:t=>rule&&ruleNamed(t)?{id:'rule:'+t,type_id:'rule'}:app.pageByTitle.get(t.toLowerCase()),showSecrets:rule}):'';
  });
  function rollText(node:HTMLElement,html:string){
    function refresh(value:string){
      // Only the sanitized Markdown enters the DOM. Decorate text nodes, leaving attributes and links intact.
      node.innerHTML=value;
      const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
      const nodes:Node[]=[];
      while(walker.nextNode())nodes.push(walker.currentNode);
      for(const n of nodes){
        if(n.parentElement?.closest('a,button,code,pre'))continue;
        const raw=n.textContent??'';
        const f=document.createDocumentFragment();
        let start=0;
        for(const m of raw.matchAll(/\b\d{1,3}d\d{1,3}\b(?:\s*[+\-]\s*\d+\b)?/gi)){
          const b=document.createElement('button');
          b.type='button';b.textContent=m[0];b.dataset.roll=m[0];b.title='Roll '+m[0];b.className='r';
          f.append(raw.slice(start,m.index),b);start=m.index+m[0].length;
        }
        if(start){f.append(raw.slice(start));n.parentNode?.replaceChild(f,n)}
      }
    }
    refresh(html);
    return {update:refresh};
  }
  /** Roll into the Dice log, named after the creature and what it is doing. */
  function throwDice(button:HTMLElement,expr:string,how=''){
    const result=roll(expr);
    if(!result)return;
    const what=button.dataset.label??button.closest('p')?.querySelector('.nm')?.textContent?.trim().replace(/( \(.*\))?\.$/,'');
    result.label=[entry.name,what,how].filter(Boolean).join(' · ');
    app.logRoll(result);
    const face=natural(result);
    app.notify(result.label+': '+result.total+(face?' (natural '+face+')':''));
  }
  function choose(e:MouseEvent){
    const button=(e.target as HTMLElement).closest<HTMLElement>('[data-roll]');
    const expr=button?.dataset.roll;
    if(!button||!expr)return;
    const d20=/^\s*1?d20(?!\d)/i.test(expr);
    showMenu(e,d20?[
      {label:'Roll',icon:'dices',hint:expr,run:()=>throwDice(button,expr)},
      {label:'Advantage',icon:'arrow-up',run:()=>throwDice(button,variant(expr,'advantage'),'advantage')},
      {label:'Disadvantage',icon:'arrow-down',run:()=>throwDice(button,variant(expr,'disadvantage'),'disadvantage')}
    ]:[
      {label:'Roll',icon:'dices',hint:expr,run:()=>throwDice(button,expr)},
      {label:'Critical hit',icon:'sparkles',hint:variant(expr,'critical'),run:()=>throwDice(button,variant(expr,'critical'),'critical')}
    ]);
  }
  function click(e:MouseEvent){
    const el=e.target as HTMLElement;
    const spell=el.closest<HTMLButtonElement>('button[data-spell]')?.dataset.spell;
    if(spell){
      const hit=compendium.bySlug(decodeURIComponent(spell));
      if(hit?.kind==='spell'){e.stopPropagation();drawer.showEntry(hit)}
      return;
    }
    const button=el.closest<HTMLElement>('[data-roll]');
    if(button?.dataset.roll){throwDice(button,button.dataset.roll);return}
    const link=el.closest<HTMLAnchorElement>('a.wikilink');
    if(!link)return;
    e.preventDefault();
    const title=link.dataset.title??'';
    const key=title.split('/').at(-1)?.toLowerCase()??'';
    // Rules link to other rules, even where an item has the same name.
    const linked=ruleNamed(title.split('/').at(-1)??'');
    if(rule&&linked){drawer.showRule(linked.name,linked.category,linked.url);return}
    const hit=compendium.bySlug(title)??compendium.entries.find(x=>x.name.toLowerCase()===key&&x.data.edition===d.edition)??compendium.entries.find(x=>x.name.toLowerCase()===key);
    if(hit){drawer.showEntry(hit);return}
    if(linked)drawer.showRule(linked.name,linked.category,linked.url);
    else if(app.pageByTitle.has(title.toLowerCase()))app.openTitle(title);
    else app.notify('No matching reference found.');
  }
</script>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<article class="reference-card" onclick={click} oncontextmenu={choose}>
  <header>
    {#if entry.kind==='spell'}<span class="school"><SpellSigil school={words(d.school)} size={42}/></span>
    {:else if pictured(entry)}<span class="school"><ItemSigil {entry} size={42}/></span>{/if}
    <h3>{entry.name||'New creature'}{#if marked}<span class="type">{referenceType(entry)}</span>{/if}</h3>
    <small>{sourceName(entry)}</small>
    {#if !preview&&entry.kind==='monster'}<CreatureActions {entry} {npc}/>{/if}
    {#if !preview&&marked&&!app.playerView}
      {@const edit=entry.source==='Custom'?'Edit':'Edit a copy'}
      <button class="close" type="button" title={edit} aria-label={edit} onclick={()=>{drawer.close();openBuilder(entry.kind,entry.slug)}}><Icon name="pencil" size={13}/></button>
    {/if}
    {#if close}<button type="button" class="close" title="Close (Esc)" aria-label="Close reference" onclick={close}><Icon name="x" size={14}/></button>{/if}
  </header>
  {#if entry.kind==='monster'}
    {#key entry.slug}<Statblock {entry}/>{/key}
  {:else}
    {#if !marked}<p class="type">{referenceType(entry)}</p>{/if}
    <div class="rule"></div>
    {#each facts as [label,value]}
      <div class="fact"><strong>{label}.</strong> <span use:rollText={value.replaceAll('&','&amp;').replaceAll('<','&lt;')}></span></div>
    {/each}
    {#if facts.length&&body}<div class="rule"></div>{/if}
    <div class="copy" use:rollText={body}></div>
  {/if}
</article>
<style>
  .reference-card{
    --card-paper:color-mix(in srgb,var(--parchment) 58%,var(--on-art));
    --card-ink:var(--parchment-ink);
    --card-muted:color-mix(in srgb,var(--card-ink) 68%,var(--card-paper));
    --card-red:color-mix(in srgb,var(--copper) 81%,var(--binding));
    --card-tint:color-mix(in srgb,var(--copper) 12%,transparent);
    --card-trim:color-mix(in srgb,var(--brass) 70%,var(--card-paper));
    color:var(--card-ink);background:var(--card-paper);font:400 13px/1.46 var(--font-ui);
    padding:12px 14px 13px;border-block:3px double var(--card-trim);
    box-shadow:inset 0 0 0 1px var(--card-tint),var(--paper-shadow);overflow-wrap:anywhere;
    container-type:inline-size;text-align:left;min-width:0;width:100%;color-scheme:light
  }
  :global(.manuscript) .reference-card{--card-paper:var(--bg-embed);--card-red:var(--link)}
  header{display:flex;align-items:start;gap:1px}
  :global(html.theme-cards) .reference-card{
    --card-paper:var(--bg-note);--card-ink:var(--ink);--card-red:var(--accent);
    --card-muted:var(--ink-2);--card-tint:var(--accent-soft);--card-trim:var(--line-strong);
    --copper:var(--accent);color-scheme:inherit
  }
  h3{font:650 24px/1.06 var(--font-display);font-variant:small-caps;letter-spacing:.025em;flex:1;min-width:0;margin:2px 4px 0 0;color:var(--card-red)}
  small{font-size:10.5px;line-height:1.22;text-align:right;color:var(--card-muted);max-width:35%;margin:2px 6px 0 0}
  .close{display:grid;place-items:center;color:var(--card-muted);height:24px;width:22px}
  .close:hover{background:var(--card-tint)}
  .type,.reference-card :global(.sb .type){font:italic 12px/1.35 var(--font-ui);margin:3px 0}
  .school{margin-right:9px}
  h3 .type{display:block;color:var(--card-ink);font-variant:normal;letter-spacing:0}
  .rule,.reference-card :global(.sb .rule){height:4px;clip-path:polygon(0 0,100% 48%,0 100%);background:var(--copper);margin:6px 0}
  .fact,.reference-card :global(.sb .fact){margin:2px 0}
  strong,.reference-card :global(.sb strong){color:var(--card-red);font-weight:700}
  .reference-card :global(.r),.copy :global(a){color:var(--card-red);font:inherit;padding:0;text-decoration:underline dotted;text-underline-offset:3px}
  .reference-card :global(.r:hover),.copy :global(a:hover){background:var(--card-tint);cursor:pointer}
  .copy :global(p),.copy :global(ul){margin:7px 0}
  .copy :global(ul){padding-left:18px}
  .copy :global(table){width:100%;font-size:12px;border-collapse:collapse}
  .copy :global(td),.copy :global(th){padding:4px;border:1px solid var(--card-tint)}
  .copy{overflow-x:auto}
  .copy :global(h2),.copy :global(h3){font:600 16px/1.2 var(--font-display);margin:12px 0 4px;color:var(--card-red)}
  @container(max-width:320px){h3{font-size:20px}small{max-width:30%;font-size:10px}}
</style>

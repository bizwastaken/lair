<script lang="ts">
  // Template gallery: start a page from a guided template (built in, or saved
  // from one of your own pages), or from a type's blank page.
  import {untrack} from 'svelte';
  import {toolkit} from '../toolkit.svelte';
  import { app } from '../store.svelte';
  import {isWorldFact} from '../props/reference';
  import { cardTypeIds, starterBody, SESSION_BODY } from '../seed';
  import { isPartyMember, legacyRole } from '../noteFolders';
  import { calloutBlocks } from '../callouts';
  import { customiseTemplate, matchesTemplate, sessionDefaults, sessionLayouts, splitSections } from '../templates';
  import { carryPlan, planNote, readDraft, sessionTitle, wholePlan, type Draft, type SessionPlan } from '../sessionPlan';
  import { fmtIso } from '../calendar';
  import { extractLinks, WIKILINK } from '../links';
  import type { Template } from '../templates';
  import Icon from './Icon.svelte';

  let filter = $state<string | null>(null);
  let creating = $state(false);
  let chosen = $state<Template | null>(null);
  let sections = $state<number[]>([]);
  let fields = $state<string[]>([]);
  let blocks = $state<string[]>([]);
  let query = $state('');
  let mine = $state(untrack(() => app.prefs.templatesMine));
  // Opened with Plan a session: the note becomes the next planned session.
  let planned = $state(false);
  let carry = $state(true);
  const people = $derived(cardTypeIds(app.types).get('character'));
  const list = $derived(app.templatesFor(filter === '_party' ? null : filter).filter(t => {
    if (!app.typeById.has(t.typeId) || (mine && !t.custom) || !matchesTemplate(t,query)) return false;
    const party = t.typeId === people && isPartyMember(t.subtype ?? '');
    if (filter === '_party') return party;
    if (filter && party) return false;
    return t.custom || t.typeId !== people || !legacyRole(t.subtype ?? '') || !!query.trim();
  }));
  $effect(()=>{
    if(!toolkit.templateFilter)return;
    filter=toolkit.templateFilter.typeId;
    planned=!!toolkit.templateFilter.planning;carry=true;
    toolkit.templateFilter=undefined;
    chosen=null;query='';mine=false;selectedId='';
  });
  const session = $derived(cardTypeIds(app.types).get('session') ?? 'session');
  const planning = $derived(planned && filter === session);
  const draft = $derived(readDraft(app.settings.sessionPlanV1 as Draft | SessionPlan | null, app.pageById, fmtIso(app.today)));
  const unfinished = $derived.by((): Template | undefined => {
    if (!planning || !wholePlan(draft.body)) return;
    const layout = app.templatesFor(session).find(t => !t.custom && t.id === draft.layout);
    return { ...layout, id: '_plan', typeId: session, icon: 'feather', name: draft.title.trim() || 'Your unfinished plan',
      description: 'The plan you already started. Everything you wrote is kept.', body: draft.body };
  });
  const lines = $derived(planning && !wholePlan(draft.body) ? draft.body.split(/\r?\n/).map(l => l.trim()).filter(Boolean) : []);
  const plain = (line: string) => line.replace(/^[-*+]\s+(?:\[.\]\s+)?/, '').replace(WIKILINK, (_, title, alias) => alias || title);
  const outline = (t: Template) => splitSections(t.body).filter((s) => s.heading);

  let selectedId = $state('');
  const options = $derived.by((): Template[] => {
    const type = filter && app.typeById.get(filter);
    if (!type || mine) return list;
    const blank: Template = {
      id: '_blank.' + type.id, typeId: type.id, icon: 'file',
      name: 'Blank ' + type.name.toLowerCase(),
      description: 'An empty page with the usual properties and no writing prompts.',
      body: starterBody(type,cardTypeIds(app.types).get('session')===type.id)
    };
    if (type.id===cardTypeIds(app.types).get('session')) {
      const first=app.kind==='oneshot'?'one-shot':'campaign-session';
      const ordered=list.filter(t=>!planning||t.subtype!=='Scene').sort((a,b)=>Number(b.id===first)-Number(a.id===first)||Number(a.id==='scene')-Number(b.id==='scene'));
      if (unfinished&&matchesTemplate(unfinished,query)) ordered.unshift(unfinished);
      if (blank.body.trim()===SESSION_BODY.trim()) return ordered;
      blank.name='Default session';
      blank.description='Use the session layout set in this campaign.';
      return matchesTemplate(blank,query) ? [...ordered,blank] : ordered;
    }
    return matchesTemplate(blank,query) ? [blank,...list] : list;
  });
  const selected = $derived(options.find(t=>t.id===selectedId) ?? options[0]);
  function configure(t: Template) {
    chosen = t;
    sections = splitSections(t.body).map((_, i) => i);
    fields = t.fields?.map((f) => f.key) ?? [];
    blocks = [];
  }
  async function create(t: Template) {
    if (creating) return;
    creating = true;
    try {
      // Null when naming was cancelled: the template stays open.
      if(planning){if(!await plan(t))return}
      else if(!t.subtype){
        if(await app.chooseNote(t.typeId,{template:t})===null||app.gallery)return;
      }else if(!await app.createFrom(t))return;
      chosen = null;
    } catch { app.notify('Could not create the page.', 'error'); }
    finally { creating = false; }
  }
  async function plan(t: Template) {
    const whole = t.id === '_plan', used = whole || (carry && !!lines.length);
    const body = used && !whole ? carryPlan(t.body, draft.body) : t.body;
    const count = app.pages.filter(p => p.type_id === session && p.subtype !== 'Scene').length;
    const title = draft.title.trim();
    const quest = cardTypeIds(app.types).get('quest') ?? 'quest';
    const quests = extractLinks(body, {}).flatMap(name => app.pageByTitle.get(name) ?? []).filter(p => p.type_id === quest);
    const day = fmtIso(app.today);
    const named = used && !app.pageByTitle.has(title.toLowerCase()) ? title : '';
    const note = planNote({ title: named, day: whole ? draft.day : day, body }, sessionTitle(count, app.pageByTitle), quests);
    const made = await app.createFrom({ ...t, body }, named, { ...sessionDefaults(sessionLayouts[0], day), ...note.props });
    if (!made) return false;
    planned = false;
    if (used) await app.setSetting('sessionPlanV1', null);
    return true;
  }
  function properties(t: Template) {
    const base=app.typeById.get(t.typeId)?.fields.filter(f=>!f.subtypes?.length||f.subtypes.includes(t.subtype??'')) ?? [];
    return [...new Set([...base,...(t.fields??[])].filter(f=>isWorldFact(f.key,t.typeId)).map(f=>f.label))];
  }
</script>

<div class="gallery">
    {#if chosen}
      {@const current = chosen}
      <section class="configure">
        <header>
          <button class="btn small ghost" onclick={() => (chosen = null)}><Icon name="arrow-left" size={14} /> Templates</button>
          <button class="btn primary" disabled={creating} onclick={() => create(customiseTemplate(current, sections, fields, blocks))}>Create page</button>
        </header>
        <h2 class="display">{current.name}</h2>
        <p class="muted">{current.description}</p>
        <div class="options">
          <section>
            <h3>Sections</h3>
            {#each splitSections(current.body) as s, i}
              {#if s.heading}
                <label><input type="checkbox" value={i} bind:group={sections} />
                  <span>{s.heading.replace(/^#+\s*/, '')}<small>{s.prompt}</small></span>
                </label>
              {/if}
            {/each}
          </section>
          <section>
            <h3>Infobox</h3>
            <p class="muted">The page type keeps its usual properties.</p>
            {#each current.fields ?? [] as f}
              <label><input type="checkbox" value={f.key} bind:group={fields} />{f.label}</label>
            {/each}
          </section>
          <section>
            <h3>Extra callouts</h3>
            {#each calloutBlocks as b}
              <label><input type="checkbox" value={b.text} bind:group={blocks} />{b.label}</label>
            {/each}
          </section>
        </div>
      </section>
    {:else}
    <aside class="types">
      <div class="label head">Category</div>
      <button class:on={filter === null} onclick={() => (filter = null)}><Icon name="layers" size={14} /> All</button>
      {#each app.types as t (t.id)}
        <button class:on={filter === t.id} onclick={() => (filter = t.id)}>
          <Icon name={t.icon} size={14} /> {t.plural}
        </button>
      {/each}
      {#if people}<button class:on={filter==='_party'} onclick={()=>filter='_party'}><Icon name="users" size={14}/> Party</button>{/if}
    </aside>
    <section class="browse">
      <div class="find">
        <input class="input" type="search" placeholder="Search templates…" aria-label="Search templates" bind:value={query} />
        <button class="btn small" class:on={mine} aria-pressed={mine} onclick={() => (mine = !mine)}>Yours</button>
      </div>
      <div class="choices" role="group" aria-label="Choose a template">
        {#each options as t (t.id)}
          <button class="choice" aria-pressed={selected.id===t.id} onclick={()=>selectedId=t.id}>
            <span class="ic"><Icon name={t.icon??app.typeById.get(t.typeId)?.icon??'file-text'} size={17}/></span>
            <span>
              <strong>{t.name}</strong>
              <span class="desc">{t.description}</span>
            </span>
            {#if selected.id===t.id}<Icon name="check" size={16}/>{/if}
          </button>
        {:else}
          <p class="muted">{mine && !query ? 'Save a page as a template from its menu to reuse its sections and properties.' : 'No matching templates.'}</p>
        {/each}
      </div>
    </section>
    {#if selected}
      {#key selected.id}
        {@const type=app.typeById.get(selected.typeId)}
        {@const headings=outline(selected)}
        {@const props=properties(selected)}
        <section class="preview" aria-label="Template preview">
          <header>
            <div>
              <div class="label">{type?.name} · {selected.custom?'Your template':'Preview'}</div>
              <h2>{selected.name}</h2>
            </div>
            <div class="actions">
              <button class="btn small" disabled={creating} onclick={()=>configure(selected)}>Customise</button>
              <button class="btn small primary" disabled={creating} onclick={()=>create(selected)}><Icon name="plus" size={14}/>Create {selected.typeId===session?'session':'page'}</button>
            </div>
          </header>
          {#if selected.custom}
            {@const own=selected}
            <label class="own">What it’s for
              <input class="input" value={own.description} placeholder="One line to remind you when to use it" onchange={e=>app.explainTemplate(own.id,e.currentTarget.value)}/>
            </label>
          {:else if selected.typeId!==session}<p class="about">{selected.description}</p>{/if}
          {#if props.length}
            <details open={selected.typeId!==session}>
              <summary>Infobox · {props.length} fields</summary>
              <div class="props">{#each props as name}<span>{name}</span>{/each}</div>
            </details>
          {/if}
          {#if lines.length}
            <label class="carry"><input type="checkbox" bind:checked={carry}/>
              <span>Add what you saved for this session<small>{lines.slice(0,4).map(plain).join(' · ')}{lines.length>4?` · ${lines.length-4} more`:''}</small></span>
            </label>
          {/if}
          <h3>Sections</h3>
          <ol>
            {#each headings as s}
              <li><strong>{s.heading.replace(/^#+\s*/, '')}</strong>
                {#if s.prompt}<p>{s.prompt}</p>{/if}
              </li>
            {:else}
              <li>Freeform note</li>
            {/each}
          </ol>
        </section>
      {/key}
    {/if}
    {/if}
</div>

<style>
  .gallery{height:100%;display:grid;grid-template-columns:165px minmax(300px,2fr) minmax(0,3fr);grid-template-rows:minmax(0,1fr);max-width:1370px;margin:auto;gap:20px;color:var(--ink)}
  .configure{grid-area:1/1/-1/-1;overflow:auto;padding:6px 12px}
  header,.actions,.find,.types button,.options label,.props{display:flex;gap:9px;align-items:center}
  header{justify-content:space-between;flex-wrap:wrap;gap:14px}
  .options{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:24px;font-size:14px}
  .options label{align-items:baseline;padding:6px 0;cursor:pointer}
  .options small{display:block;color:var(--ink-2);line-height:1.5;margin-top:3px}
  input[type=checkbox]{accent-color:var(--accent)}
  .label{font:650 11px var(--font-ui);letter-spacing:.09em;text-transform:uppercase;color:var(--ink-2)}
  .types{overflow:auto;border-right:1px solid var(--line);padding-right:12px;display:flex;flex-direction:column;gap:3px}
  .head{padding:10px}
  .types button{padding:9px 10px;border-radius:4px;font-size:13px;white-space:nowrap;color:var(--ink)}
  .types button :global(svg),.ic,.choice[aria-pressed=true]{color:var(--h1)}
  .types button:hover,.choice:hover{background:var(--bg-input)}
  .types button.on,.find .on{background:var(--bg-raised);box-shadow:inset 3px 0 var(--h1);font-weight:600;color:var(--ink)}
  .browse{display:flex;flex-direction:column;min-height:0;min-width:0;gap:12px}
  .find input{flex:1;min-width:0;font-size:13px}
  .choices{overflow:auto;padding:2px 4px 3px 2px}
  .choice{min-height:106px;display:grid;width:100%;grid-template-columns:20px minmax(0,1fr) 16px;align-items:start;gap:10px;padding:16px 14px 14px;margin-bottom:9px;border-radius:5px;border:1px solid var(--line-strong);background:var(--bg-raised);text-align:left;overflow-wrap:anywhere;color:var(--ink)}
  .choice[aria-pressed=true]{box-shadow:inset 3px 0 var(--h1);border-color:var(--h1);background:var(--bg-input)}
  strong{font:600 19px/1.15 var(--font-display)}
  .desc,li p{display:block;font:400 13px/1.5 var(--font-ui);margin:4px 0 0;color:var(--ink-2)}
  .preview summary{cursor:pointer;margin:14px 0 8px;font:500 13px var(--font-ui);color:var(--ink-2)}
  .preview{min-width:0;overflow:auto;background:var(--bg-raised);border:1px solid var(--line-strong);border-top:3px solid var(--h1);border-radius:4px;padding:0 clamp(16px,2cqi,30px) 16px;align-self:start;width:100%;max-height:100%;overflow-wrap:anywhere}
  .preview header{position:sticky;top:0;padding:20px 0 14px;border-bottom:1px solid var(--line-strong);background:var(--bg-raised)}
  h2{font:600 30px/1.1 var(--font-display);color:var(--ink);margin:8px 0 0}
  h3{font:650 11px var(--font-ui);letter-spacing:.1em;text-transform:uppercase;color:var(--h1);margin:24px 0 12px}
  .about{margin:14px 0 0;font:14.5px/1.5 var(--font-ui);color:var(--ink)}
  .carry{display:flex;gap:9px;align-items:baseline;margin-top:14px;font-size:14px;cursor:pointer}
  .carry small{display:block;margin-top:3px;font-size:13px;line-height:1.5;color:var(--ink-2)}
  .own{display:block;margin-top:14px;font-size:13px;color:var(--ink-2)}
  .own input{width:100%;margin-top:5px}
  .props{flex-wrap:wrap;gap:5px}
  .props span{font-size:12px;border:1px solid var(--line-strong);border-radius:4px;padding:4px 8px}
  ol{list-style:none;padding:0;margin:0}
  li{padding:12px 0;border-top:1px solid var(--line)}
  @container(max-width:900px){
    .gallery{grid-template-columns:minmax(260px,2fr) minmax(0,3fr);grid-template-rows:auto minmax(0,1fr);gap:12px}
    .types{grid-column:1/-1;flex-direction:row;border:0;padding:0 0 5px}
    .head{display:none}
    .options{grid-template-columns:1fr}
  }
  @container(max-width:620px){
    .gallery{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(118px,35%) minmax(0,1fr)}
    .preview header{position:static;padding:12px 0}
    .choice{padding:9px 12px;min-height:auto}
    .browse{gap:6px}
    .actions{flex-wrap:wrap}
  }
</style>

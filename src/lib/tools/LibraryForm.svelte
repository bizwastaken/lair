<script lang="ts">
  import {untrack} from 'svelte';
  import ReferenceCard from './ReferenceCard.svelte';
  import {app} from '../store.svelte';
  import type {Entry} from './compendium.svelte';
  import {referenceFacts,words} from './referenceFormat';
  import {homebrew} from './homebrew.svelte';

  let {kind,base,copy,close}:{kind:string;base?:Entry;copy?:boolean;close:(saved?:Entry)=>void}=$props();
  const original=untrack(()=>base);
  const d=original?.data??{};
  const editing=original?.source==='Custom'&&!untrack(()=>copy);
  const spell=untrack(()=>kind==='Spells');
  const noun=spell?'spell':'item';
  const slug=editing?original.slug:'custom-'+crypto.randomUUID();
  let name=$state(original?original.name+(editing?'':' (copy)'):'');
  let type=$state(original?.kind??(spell?'spell':'item'));
  let busy=$state(false);
  const components=original?referenceFacts(original).find(([k])=>k==='Components')?.[1]??'':'';
  const fields=$state({
    description:words(d.description),level:d.level??0,school:words(d.school),casting_time:words(d.casting_time),
    range:spell?words(d.range):'',components,duration:words(d.duration),concentration:!!d.concentration,ritual:!!d.ritual,
    classes:words(d.classes),save:words(d.saving_throw?.ability),at_higher_levels:words(d.at_higher_levels),
    category:words(original?.kind==='item'?d.type:d.category),weight:d.weight,cost:d.cost,rarity:words(d.rarity),
    attunement:!!d.attunement,dice:words(d.damage?.dice),damage:words(d.damage?.type),ac:d.ac?.base,
    dex:!!d.ac?.add_dex,properties:words(d.properties),charges:d.charges?.max,recharge:words(d.charges?.recharge),
    normal:d.range?.normal,long:d.range?.long,damageTypes:words(d.damage?.types)
  });
  const initial=$state.snapshot(fields);
  const entry=$derived.by(():Entry=>{
    const f={...fields};
    const data:Entry['data']={...d,name:name.trim()||'Untitled '+noun,slug,source:'Custom'};
    // Keep structured source fields intact when only the name or text changed.
    const keys:(keyof typeof f)[]=spell
      ?['description','level','school','casting_time','range','components','duration','concentration','ritual','at_higher_levels']
      :['description','weight','cost','rarity','attunement'];
    for(const key of keys)if(!original||f[key]!==initial[key])data[key]=f[key];
    const list=(s:string)=>s.split(',').map(t=>t.trim()).filter(Boolean);
    if(spell){
      if(f.damageTypes!==initial.damageTypes)data.damage={...d.damage,types:list(f.damageTypes)};
      if(f.classes!==initial.classes)data.classes=list(f.classes);
      if(f.save!==initial.save)data.saving_throw=f.save?{...d.saving_throw,ability:f.save}:undefined;
    }else{
      if(f.category!==initial.category||type!==original?.kind)data[type==='item'?'type':'category']=f.category;
      if(f.properties!==initial.properties)data.properties=list(f.properties);
      if(f.charges!==initial.charges||f.recharge!==initial.recharge)data.charges=f.charges?{...d.charges,max:f.charges,recharge:f.recharge}:undefined;
      if(type==='weapon'){
        data.damage={...d.damage,dice:f.dice,type:f.damage};
        if(f.normal!==initial.normal||f.long!==initial.long)data.range=f.normal?{...d.range,normal:f.normal,long:f.long}:undefined;
      }
      if(type==='armor')data.ac={...d.ac,base:f.ac,add_dex:f.dex};
    }
    return {name:data.name,slug,source:'Custom',kind:type,data};
  });
  async function save(event:SubmitEvent){
    event.preventDefault();
    if(!name.trim()||busy)return;
    busy=true;
    try{
      await homebrew.save($state.snapshot(entry));
      app.notify(entry.name+' saved to the Library.');
      close($state.snapshot(entry));
    }catch{app.notify('Could not save to the Library. Reopen the campaign and try again.','error')}
    finally{busy=false}
  }
</script>
<div class="layout">
<form onsubmit={save}>
  <h3>{editing?'Edit':original?'Copy':'New'} {noun}</h3>
  <p>{editing?'Changes apply to this '+noun+' in every campaign.':'Available in all campaigns and one-shots.'}</p>
  <div class="fields">
    <label class="wide">Name<input class="input" required bind:value={name}/></label>
    {#if spell}
      <label>Level<select class="input" bind:value={fields.level}>
        {#each Array.from({length:10},(_,i)=>i) as n}<option value={n}>{n?'Level '+n:'Cantrip'}</option>{/each}
      </select></label>
      <label>School<input class="input" list="spell-schools" bind:value={fields.school} placeholder="Evocation"/></label>
      <datalist id="spell-schools">{#each ['Abjuration','Conjuration','Divination','Enchantment','Evocation','Illusion','Necromancy','Transmutation'] as school}<option value={school}></option>{/each}</datalist>
      <label>Casting time<input class="input" bind:value={fields.casting_time} placeholder="1 action"/></label>
      <label>Range<input class="input" bind:value={fields.range} placeholder="60 feet"/></label>
      <label>Duration<input class="input" bind:value={fields.duration}/></label>
      <label>Saving throw<input class="input" bind:value={fields.save} placeholder="Dexterity"/></label>
      <label class="wide">Damage types<input class="input" bind:value={fields.damageTypes} placeholder="Fire, Radiant"/></label>
      <label class="wide">Components<input class="input" bind:value={fields.components} placeholder="V, S, M"/></label>
      <label class="wide">Classes<input class="input" bind:value={fields.classes} placeholder="Sorcerer, Wizard"/></label>
      <label class="check"><input type="checkbox" bind:checked={fields.concentration}/>Concentration</label>
      <label class="check"><input type="checkbox" bind:checked={fields.ritual}/>Ritual</label>
    {:else}
      <label>Kind<select class="input" bind:value={type} disabled={!!original}>
        <option value="item">Item</option><option value="weapon">Weapon</option><option value="armor">Armour</option>
      </select></label>
      <label>Category<input class="input" bind:value={fields.category} placeholder={type==='weapon'?'Martial':type==='armor'?'Light':'Wand'}/></label>
      {#if type==='weapon'}
        <label>Damage dice<input class="input" bind:value={fields.dice} placeholder="1d8"/></label>
        <label>Damage type<input class="input" bind:value={fields.damage} placeholder="Slashing"/></label>
        <label>Range (ft.)<input class="input" type="number" min="0" bind:value={fields.normal}/></label>
        <label>Long range (ft.)<input class="input" type="number" min="0" bind:value={fields.long}/></label>
      {:else if type==='armor'}
        <label>Base AC<input class="input" type="number" min="0" bind:value={fields.ac}/></label>
        <label class="check"><input type="checkbox" bind:checked={fields.dex}/>Add Dexterity modifier</label>
      {/if}
      <label>Weight (lb.)<input class="input" type="number" step="any" min="0" bind:value={fields.weight}/></label>
      <label>Cost (gp)<input class="input" type="number" step="any" min="0" bind:value={fields.cost}/></label>
      <label>Rarity<input class="input" bind:value={fields.rarity} placeholder="Uncommon"/></label>
      <label class="check"><input type="checkbox" bind:checked={fields.attunement}/>Requires attunement</label>
      <label>Maximum charges<input class="input" type="number" min="0" bind:value={fields.charges}/></label>
      <label>Recharge<input class="input" placeholder="Dawn" bind:value={fields.recharge}/></label>
      <label class="wide">Properties<input class="input" bind:value={fields.properties} placeholder="Separate properties with commas"/></label>
    {/if}
    <label class="wide">Description<textarea class="input" rows="6" bind:value={fields.description}></textarea></label>
    {#if spell}<label class="wide">At higher levels<textarea class="input" rows="3" bind:value={fields.at_higher_levels}></textarea></label>{/if}
  </div>
  <footer>
    <button type="button" class="btn ghost" disabled={busy} onclick={()=>close()}>Cancel</button>
    <button class="btn primary" disabled={busy||!name.trim()}>Save to Library</button>
  </footer>
</form>
<aside>
  <h3>Preview</h3>
  <ReferenceCard {entry} preview/>
</aside>
</div>
<style>
  .layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(310px,38%);align-items:start;gap:clamp(18px,3cqw,36px)}
  aside{position:sticky;top:0;min-width:0;overflow-wrap:anywhere}
  aside h3{margin-bottom:12px}
  @container(max-width:715px){.layout{grid-template-columns:minmax(0,1fr);gap:0}aside{position:static}}
  h3{font:600 22px var(--font-display);margin:16px 0 4px}
  p{color:var(--ink-2);margin:0 0 16px}
  .fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  @container(max-width:340px){.fields{grid-template-columns:minmax(0,1fr)}}
  .wide{grid-column:1/-1}
  label{display:grid;gap:5px;font-weight:550;min-width:0}
  .check{display:flex;align-items:center;align-self:center}
  .input{width:100%;min-width:0;font-weight:400}
  textarea{resize:vertical}
  footer{display:flex;gap:10px;justify-content:flex-end;padding:14px 0;border-top:1px solid var(--line);margin-top:16px}
</style>

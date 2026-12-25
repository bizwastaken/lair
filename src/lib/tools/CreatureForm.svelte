<script lang="ts">
  import {app} from '../store.svelte';
  import {dismiss,inspectCreature} from '../toolkit.svelte';
  import {compendium,vitals,type Entry} from './compendium.svelte';
  import {drawer} from './reference.svelte';
  import Icon from '../components/Icon.svelte';
  import ReferenceCard from './ReferenceCard.svelte';
  import {cardTypeIds} from '../seed';
  import {roundOfAttacks,saveDamage,benchmark,challengeCheck,hitPoints,attackText,damageTypes,splitTags,toggleDefence} from './creatureBuilder';
  import {mod,signed} from './dice';
  import {profBonus,xpOf} from './compendium.svelte';
  import {cap,words} from './referenceFormat';
  import {untrack} from 'svelte';
  let {base:seed,editing}:{base?:Entry;editing:boolean}=$props();
  const base=untrack(()=>seed);
  const d=base?.data??{};
  const v=base?vitals(base):null;
  let code=$state(false);
  let alignment=$state<string>(typeof d.alignment==='string'?d.alignment:'');
  let subtype=$state(words(d.subtype));
  let armor=$state(words(d.ac?.[0]?.from));
  const movement=$state<Record<string,number>>(Object.fromEntries(['burrow','climb','fly','swim'].map(k=>[k,d.speed?.[k]?.number??d.speed?.[k]??0])));
  const extras=['senses','languages','damage_vulnerabilities','damage_resistances','damage_immunities','condition_immunities'];
  const fields=$state<Record<string,string>>(Object.fromEntries(extras.map(k=>[k,words(d[k])])));
  const info=$state<Record<string,string>>({...d.journal});
  const skillMap:Record<string,string>={acrobatics:'dex','animal handling':'wis',arcana:'int',athletics:'str',deception:'cha',history:'int',insight:'wis',intimidation:'cha',investigation:'int',medicine:'wis',nature:'int',perception:'wis',performance:'cha',persuasion:'cha',religion:'int','sleight of hand':'dex',stealth:'dex',survival:'wis'};
  const trained=$state<Record<string,number>>({});
  const saving=$state<Record<string,boolean>>({});
  const jump=(doc:Document,id:string)=>doc.getElementById('sb-'+id)?.scrollIntoView({block:'start'});
  const nav=['Basics','Defence','Abilities','Skills','Senses','Resistances','Traits','Actions','Bonus actions','Reactions','Legendary actions','Note'];
  let name=$state((base?.name??'')+(base&&!untrack(()=>editing)?' (copy)':''));
  let ac=$state(v?.ac??12),hp=$state(v?.hp??10),speed=$state<number>(Number(d.speed?.walk?.number??d.speed?.walk??30));
  let type=$state<string>(d.type?.type??d.type??'humanoid'),cr=$state(v?.cr||'1/4');
  const pb=$derived(profBonus(cr));
  let size=$state<string>(Array.isArray(d.size)?d.size[0]:d.size??'M');
  const abilities=$state<Record<string,number>>({str:10,dex:10,con:10,int:10,wis:10,cha:10,...d.abilities});
  let hitDice=$state(v?.formula??'');
  let automatic=$state(false);
  let diceCount=$state(Number(/^(\d+)d/i.exec(v?.formula??'')?.[1])||4);
  const calculated=$derived(hitPoints(diceCount,size,abilities.con));
  const effectiveHP=$derived(automatic&&calculated?calculated.average:hp);
  const formula=$derived(automatic&&calculated?calculated.formula:hitDice);
  const conditions=['blinded','charmed','deafened','exhaustion','frightened','grappled','incapacitated','invisible','paralyzed','petrified','poisoned','prone','restrained','stunned','unconscious'];
  let attack=$state(false),attackName=$state(''),ability=$state('str'),damage=$state('slashing');
  let ranged=$state(false),distance=$state(5),dice=$state('1d6');
  const attackPreview=$derived(attackText(ranged,distance,mod(abilities[ability]),pb,dice,damage));
  function addAttack(){
    if(!attackPreview||!attackName.trim())return;
    rows.push({kind:'actions',name:attackName.trim(),text:attackPreview,original:null});
    attack=false;attackName='';
  }
  const sections={traits:'Trait',actions:'Action',bonus_actions:'Bonus action',reactions:'Reaction',legendary_actions:'Legendary action'};
  const rows=$state(Object.entries(sections).flatMap(([kind])=>((d[kind]??[]) as any[]).map(original=>({
    kind,original,name:String(original.name??''),text:(original.entries??[]).map((x:any)=>typeof x==='string'?x:JSON.stringify(x)).join('\n') as string
  }))));
  function add(kind:string){rows.push({kind,name:'',text:'',original:null})}
  const slug=untrack(()=>editing?base!.slug:'custom-'+crypto.randomUUID());
  function rank(skill:string){
    if(skill in trained)return trained[skill];
    if(d.skills?.[skill]==null)return 0;
    return d.skills[skill]-mod(d.abilities?.[skillMap[skill]]??10)>=2*profBonus(v?.cr??'')?2:1;
  }
  function build():Entry{
    const data:Entry['data']={...d,name:name.trim(),slug,source:'Custom',abilities:{...abilities},cr:cr===v?.cr?d.cr:cr,
      type:d.type?.type===type?d.type:type,size:size===(Array.isArray(d.size)?d.size[0]:d.size)?d.size:[size],
      ac:ac===v?.ac?d.ac:[ac],hp:effectiveHP===v?.hp&&formula===v?.formula?d.hp:{average:effectiveHP,formula:formula.trim()},speed:{...d.speed,walk:speed}};
    if(cr!==v?.cr)delete data.xp;
    if(alignment||typeof d.alignment==='string')data.alignment=alignment;
    if(subtype!==words(d.subtype))data.subtype=subtype;
    if(armor!==words(d.ac?.[0]?.from)||ac!==v?.ac)data.ac=[{ac,from:armor?[armor]:[]}];
    for(const [k,n] of Object.entries(movement)){
      if(n)data.speed[k]=typeof d.speed?.[k]==='object'?{...d.speed[k],number:n}:n;
      else delete data.speed[k];
    }
    for(const key of extras)if(fields[key]!==words(d[key]))data[key]=fields[key].split(',').map(x=>x.trim()).filter(Boolean);
    const saves={...d.saves},skills={...d.skills};
    for(const a of Object.keys(abilities)){
      if(a in saving||d.saves?.[a]!=null&&(abilities[a]!==d.abilities?.[a]||cr!==v?.cr)){
        if(saving[a]??true)saves[a]=mod(abilities[a])+pb;
        else delete saves[a];
      }
    }
    for(const [k,a] of Object.entries(skillMap)){
      if(k in trained||abilities[a]!==d.abilities?.[a]||cr!==v?.cr){
        if(rank(k))skills[k]=mod(abilities[a])+pb*rank(k);
        else delete skills[k];
      }
    }
    data.skills=Object.keys(skills).length?skills:undefined;
    data.saves=Object.keys(saves).length?saves:undefined;
    if(!d.passive_perception||'perception' in trained||abilities.wis!==d.abilities?.wis||cr!==v?.cr)
      data.passive_perception=10+(skills.perception??mod(abilities.wis));
    data.journal={...info};
    for(const kind of Object.keys(sections)){
      data[kind]=rows.filter(r=>r.kind===kind).map(r=>{
        const orig=r.original;
        const text=orig?.entries?.map((x:any)=>typeof x==='string'?x:JSON.stringify(x)).join('\n');
        return text===r.text?{...orig,name:r.name}:{name:r.name,entries:[r.text]};
      });
    }
    return {name:data.name,slug,source:'Custom',kind:'monster',data};
  }
  const result=$derived(build());
  const target=$derived(benchmark(cr));
  let roundDamage=$state<number|undefined>();
  let attackBonus=$state<number|undefined>();
  const deeds=$derived(rows.filter(r=>r.kind==='actions'));
  const stats=$derived({abilities,proficiency:pb});
  const strike=$derived(roundOfAttacks(deeds,stats));
  const effects=$derived(saveDamage(deeds,stats));
  const estimate=$derived(challengeCheck(effectiveHP,ac,roundDamage??strike.damage,attackBonus??strike.bonus));
  let busy=$state(false);
  async function save(e:SubmitEvent){
    e.preventDefault();
    if(!name.trim()||busy)return;
    busy=true;
    try{
      await app.setSetting('customCreatures',[$state.snapshot(result),...compendium.custom.filter(e=>e.slug!==slug)]);
      if(e.submitter?.id==='bestiary'){
        const links=(app.settings.referenceLinks as Record<string,string>)??{};
        const found=app.pages.find(p=>links[p.id]===slug);
        if(found)app.openPage(found.id);
        else{
          const body=Object.entries(info).filter(([,text])=>text.trim()).map(([label,text])=>'## '+label+'\n\n'+text).join('\n\n');
          const page=await app.newPage(cardTypeIds(app.types).get('creature')??'creature',name.trim(),{body,props:{cr},subtype:cap(type)});
          if(!page)return;
          await app.setSetting('referenceLinks',{...links,[page.id]:slug});
        }
        dismiss('Statblock Builder');
      }else{dismiss('Statblock Builder');drawer.close();inspectCreature(slug)}
    }catch{app.notify('Could not save this creature.','error')}
    finally{busy=false}
  }
</script>
<form onsubmit={save}>
  <nav>{#each nav as label}<button type="button" onclick={e=>jump(e.currentTarget.ownerDocument,label)}>{label}</button>{/each}</nav>
  <div class="fields">
    <section id="sb-Basics">
      <h3>Basics</h3>
      <label>Creature name<input class="input" required bind:value={name} placeholder="Creature name"/></label>
      <div class="row">
        <label>Size<select class="input" bind:value={size}>
          {#each Object.entries({T:'Tiny',S:'Small',M:'Medium',L:'Large',H:'Huge',G:'Gargantuan'}) as [k,t]}
            <option value={size===t.toLowerCase()?size:k}>{t}</option>
          {/each}
        </select></label>
        <label>Type<input class="input" required bind:value={type}/></label>
        <label>Subtype<input class="input" bind:value={subtype}/></label>
        <label>Alignment<input class="input" bind:value={alignment} placeholder={words(d.alignment) || 'Unaligned'}/></label>
      </div>
      <div class="row">
        <label>Challenge<select class="input" bind:value={cr}>
          {#each [...new Set(['0','1/8','1/4','1/2',...Array.from({length:30},(_,i)=>String(i+1)),v?.cr].filter(Boolean))] as value}<option {value}>{value}</option>{/each}
        </select></label>
        <p>{xpOf(result).toLocaleString()} XP · Proficiency {signed(pb)}</p>
      </div>
    </section>
    <section id="sb-Defence">
      <h3>Armour, hit points and speed</h3>
      <div class="row">
        <label>Armour class<input class="input" type="number" min="0" required bind:value={ac}/></label>
        <label>Armour from<input class="input" bind:value={armor}/></label>
        {#if automatic}
          <label>Number of dice<input class="input" type="number" required min="1" max="999" bind:value={diceCount}/></label>
          <label>Hit points<output>{calculated?calculated.average+' ('+calculated.formula+')':'—'}</output></label>
        {:else}
          <label>Hit dice<input class="input" bind:value={hitDice} placeholder="2d8 + 4"/></label>
          <label>Hit points<input class="input" type="number" min="1" required bind:value={hp}/></label>
        {/if}
      </div>
      <label class="check"><input type="checkbox" bind:checked={automatic}/> Calculate HP from size and Constitution</label>
      <div class="row">
        <label>Walk (ft)<input class="input" type="number" min="0" required bind:value={speed}/></label>
        {#each Object.keys(movement) as k}<label>{cap(k)}<input type="number" class="input" min="0" bind:value={movement[k]}/></label>{/each}
      </div>
    </section>
    <section id="sb-Abilities">
      <h3>Abilities and saves</h3>
      <div class="row">{#each Object.keys(abilities) as a}
        <div class="score">
          <label>{a.toUpperCase()} {signed(mod(abilities[a]??10))}<input class="input" type="number" min="1" max="30" required bind:value={abilities[a]}/></label>
          <label class="check"><input type="checkbox" checked={saving[a]??(d.saves?.[a]!=null)} onchange={e=>saving[a]=e.currentTarget.checked}/> Save</label>
        </div>
      {/each}</div>
    </section>
    <section id="sb-Skills"><h3>Skills</h3>
      <small>Select once for proficiency, twice for expertise and a third time to clear.</small>
      <div class="row">{#each Object.keys(skillMap) as k}
        <button type="button" class="btn small" class:primary={rank(k)>0} onclick={()=>trained[k]=(rank(k)+1)%3}>{cap(k)}{rank(k)===2?' ×2':''}</button>
      {/each}</div>
    </section>
    {#each ['Senses','Resistances'] as group,i}
      <section id={'sb-'+group}><h3>{group}</h3>
        {#each i?extras.slice(2):extras.slice(0,2) as k}
          <div class="defence">
            <label>{cap(k.replaceAll('_',' '))}<input class="input" bind:value={fields[k]} placeholder="Separate entries with commas"/></label>
            {#if i}
              <div class="tags" role="group" aria-label={cap(k.replaceAll('_',' '))}>
                {#each k==='condition_immunities'?conditions:damageTypes as tag}
                  <button type="button" aria-pressed={splitTags(fields[k]).some(v=>v.toLowerCase()===tag)}
                    onclick={()=>Object.assign(fields,toggleDefence(fields,k,tag))}>{tag}</button>
                {/each}
              </div>
            {/if}
          </div>
        {/each}
        {#if !i}<small>Passive Perception {result.data.passive_perception}</small>{/if}
      </section>
    {/each}
    {#each Object.entries(sections) as [kind,label]}
      <section id={'sb-'+label+'s'}>
        <h3>{label}s <span>
          {#if kind==='actions'}<button type="button" class="btn small" aria-expanded={attack} onclick={()=>attack=!attack}>+ Attack</button>{/if}
          <button type="button" class="btn small" onclick={()=>add(kind)}>+ {label}</button>
        </span></h3>
        {#if attack&&kind==='actions'}
          <div class="attack">
            <div class="row">
              <label>Attack name<input class="input" placeholder="Longsword" bind:value={attackName}/></label>
              <label>Attack type<select class="input" bind:value={ranged} onchange={e=>{
                const far=e.currentTarget.selectedIndex===1;
                ability=far?'dex':'str';distance=far?60:5;
              }}><option value={false}>Melee</option><option value={true}>Ranged</option></select></label>
              <label>{ranged?'Range':'Reach'} (ft)<input type="number" class="input" min="1" bind:value={distance}/></label>
            </div>
            <div class="row">
              <label>Ability<select class="input" bind:value={ability}>{#each Object.keys(abilities) as a}<option value={a}>{a.toUpperCase()} {signed(mod(abilities[a]))}</option>{/each}</select></label>
              <label>Damage dice<input class="input" bind:value={dice}/></label>
              <label>Damage type<select class="input" bind:value={damage}>{#each damageTypes as t}<option>{t}</option>{/each}</select></label>
            </div>
            <small>{attackPreview?.replace(/\x60(?:atk:|damage:)?/g,'')??'Use dice such as 2d6 and enter a distance.'}</small>
            <div class="row">
              <button type="button" class="btn small primary" disabled={!attackName.trim()||!attackPreview} onclick={addAttack}>Add attack</button>
              <button type="button" class="btn small ghost" onclick={()=>attack=false}>Cancel</button>
            </div>
          </div>
        {/if}
        {#each rows as row,i}{#if row.kind===kind}
          <div class="row"><input class="input" aria-label={label+' name'} required bind:value={row.name} placeholder="Name"/>
            <button class="btn icon ghost" type="button" aria-label="Remove feature" onclick={()=>rows.splice(i,1)}><Icon name="x"/></button>
          </div>
          <textarea class="input" rows="3" aria-label="Description" bind:value={row.text} placeholder="Melee attack `atk:+4` to hit. Hit `damage:1d6+2` slashing damage."></textarea>
        {/if}{/each}
        {#if kind==='actions'}<small>Use <code>`atk:+4`</code> and <code>`damage:1d6+2`</code> for clickable rolls.</small>{/if}
      </section>
    {/each}
    <section id="sb-Note"><h3>Note</h3>
      {#each ['Habitat','Description','Behaviour','Loot'] as key}
        <label>{key}<textarea class="input" bind:value={info[key]} rows="2"></textarea></label>
      {/each}
      <small>Included when creating a Bestiary page. Existing note text stays intact.</small>
    </section>
  </div>
  <aside>
    {#if target}
      <div class="rating">
        <div class="row"><strong>Challenge {cr}</strong>
          {#if roundDamage!=null||strike.damage}<span>Estimated CR {estimate.estimate}</span>{/if}
        </div>
        <small>Target · AC {target[0]} · {target[1]}–{target[2]} HP · +{target[3]} to hit · {target[4]}–{target[5]} damage per round · DC {target[6]}</small>
        <details>
          <summary>Defence {estimate.defence} · {roundDamage!=null||strike.damage?'Offence '+estimate.offence:'Set damage'}</summary>
          <div class="row">
            <label>Damage per round<input type="number" class="input" min="0" placeholder={String(strike.damage)} bind:value={roundDamage}/></label>
            <label>Attack bonus<input type="number" class="input" placeholder={signed(strike.bonus)} bind:value={attackBonus}/></label>
          </div>
          {#if effects.length}
            <div class="row effects">
              {#each effects as e}
                <button class="btn small" type="button" title="Use as damage per round" aria-pressed={roundDamage===e.damage} onclick={()=>roundDamage=roundDamage===e.damage?undefined:e.damage}>{e.name||'Saving throw'} · {e.damage}</button>
              {/each}
            </div>
            <small>Saving throw effects assume one target that fails. Choose one to use its damage instead.</small>
          {/if}
          <small>{strike.attacks>1?'Counts '+strike.attacks+' attacks from Multiattack.':'Counts one attack.'} Adjust for area effects or anything unusual. This estimate leaves the selected rating unchanged.</small>
        </details>
      </div>
    {/if}
    <div class="row switcher">
      <button class="btn small" type="button" class:primary={!code} onclick={()=>code=false}>Statblock</button>
      <button class="btn small" type="button" class:primary={code} onclick={()=>code=true}>Code</button>
    </div>
    {#if code}<pre>{JSON.stringify(result.data,null,2)}</pre>{:else}<ReferenceCard entry={result} preview/>{/if}
    <div class="row buttons">
      <button class="btn small" disabled={!name.trim()||busy}>{editing?'Update creature':'Create creature'}</button>
      <button class="btn primary small" id="bestiary" disabled={!name.trim()||busy}>Save to Bestiary</button>
    </div>
  </aside>
</form>
<style>
  form{display:grid;grid-template-columns:144px minmax(0,1fr) minmax(350px,32%);gap:16px;align-items:start;font-size:13px}
  nav,aside{position:sticky;top:0;max-height:calc(100dvh - 163px);overflow:auto}
  nav button{display:block;color:var(--ink-2);padding:8px 7px;text-align:left;width:100%;border-left:2px solid transparent}
  nav button:hover,nav button:focus{background:var(--bg-raised);border-left-color:var(--accent);color:var(--accent)}
  section,label,.fields,.score{display:grid;gap:7px;min-width:0}
  section{background:var(--bg-raised);padding:16px;border:1px solid var(--line);gap:12px}
  h3{margin:0;color:var(--accent);font:600 20px var(--font-display);padding-bottom:6px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between}
  .tags{display:flex;gap:4px;flex-wrap:wrap;margin-top:7px}
  .tags button{font:12px var(--font-ui);padding:4px 8px;border-radius:var(--radius-sm);border:1px solid var(--line-strong);color:var(--ink-2)}
  .tags button:hover{border-color:var(--accent)}
  .tags button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
  .attack{display:grid;gap:10px;padding:12px;background:var(--bg-note);border-left:3px solid var(--accent)}
  .check input{accent-color:var(--accent)}
  output{padding:7px 0;font-weight:600;color:var(--accent)}
  .row,.check{display:flex;align-items:center;flex-wrap:wrap;gap:7px}
  label,.score,.row>.input{flex:1;min-width:70px;font-size:12px}
  .input{width:100%;min-width:0;padding:7px;font-size:13px}
  aside{padding-right:3px}
  .rating{display:grid;gap:8px;padding:12px 14px;border-top:3px solid var(--accent);background:var(--bg-raised);margin-bottom:12px}
  .rating strong{font:600 19px var(--font-display);color:var(--h1)}
  .rating span{color:var(--accent);margin-left:auto;font-weight:600}
  .rating summary{cursor:pointer;font-size:12px}
  .rating details .row{margin:8px 0}
  .switcher{margin-bottom:12px}
  .buttons{margin-top:15px;justify-content:flex-end;position:sticky;bottom:0;padding:7px 0;background:var(--bg-note)}
  pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}
  small,p{font-size:12px;color:var(--ink-2)}
  @container(max-width:1100px){nav{display:none}form{grid-template-columns:minmax(0,1fr) 355px}}
  @container(max-width:720px){form{display:flex;flex-direction:column}aside{position:static;max-height:none;width:100%}}
</style>

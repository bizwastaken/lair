<script lang="ts">
  // The journey log: one button for the next day, and what the dice said about the days behind.
  import Icon from '../components/Icon.svelte';
  import {app} from '../store.svelte';
  import {fmtDay,fmtLong,parseDate} from '../calendar';
  import {foodDays,jobs,passed,type Outfit,type Role,type Test} from './survival';
  import {daysLeft,effort,journeyNotes,lostText,mealText,speeds,type Check,type Journey,type Speed} from './journey';
  import type {MapScale} from './routes';

  let {journey,aspect,scale,speed=$bindable(),kit,setKit,crew,busy,name,travel,back,again,end,close}:{
    journey:Journey;aspect:number;scale?:MapScale;speed:Speed;kit:Outfit;setKit:(next:Outfit)=>void;crew:string[];busy:boolean;name:(pin:string)=>string;
    travel:()=>void;back:()=>void;again:(day:number,what:'weather'|'road'|'night')=>void;end:()=>void;close:()=>void;
  }=$props();

  const total=$derived(effort(journey,aspect));
  const there=$derived(journey.gone>=total-1e-9);
  const left=$derived(daysLeft(journey,aspect,scale,speed));
  const goal=$derived(name(journey.points.at(-1)?.pin??''));
  const date=(iso:string)=>{const d=parseDate(iso);return d?fmtLong(app.calendar,d):iso};
  let sure=$state(false);
  const change=(patch:Partial<Outfit>)=>setKit({...$state.snapshot(kit) as Outfit,...patch});
  const count=(e:Event,least:number)=>{const v=(e.currentTarget as HTMLInputElement).valueAsNumber;return Number.isFinite(v)?Math.max(least,Math.round(v)):least};
  const give=(role:Role,patch:object)=>change({jobs:{...$state.snapshot(kit.jobs),[role]:{...$state.snapshot(kit.jobs[role]),...patch}}});
  const sum=(t:Test)=>(t.who?t.who+' rolled ':'Rolled ')+t.roll+(t.bonus?(t.bonus>0?' + ':' − ')+Math.abs(t.bonus)+' = '+(t.roll+t.bonus):'')+', needing '+t.need;
  async function copy(){
    try{await navigator.clipboard.writeText(journeyNotes($state.snapshot(journey) as Journey,date,name));app.notify('Journey copied. Paste it into any note.')}
    catch{app.notify('Could not copy the journey.','error')}
  }
</script>

{#snippet check(label:string,c:Check,day:number,what:'road'|'night')}
  <div class="check" class:met={!!c.text}>
    <span class="die" title={'Rolled '+c.roll+' on a d20. Trouble comes on '+c.need+(c.need<20?' or higher.':'.')}>{c.roll}</span>
    <span class="what"><small>{label}</small>{c.text??'Nothing happens'}{#if c.text&&c.seen}<small title={sum(c.seen)}>{passed(c.seen)?(c.seen.who||'The lookout')+' sees it coming':'It takes them by surprise'}</small>{/if}</span>
    <button onclick={()=>again(day,what)}>{c.text?'Roll again':'Roll one'}</button>
  </div>
{/snippet}

<section class="journey" aria-label="Journey">
  <header><h3 class="display">{journey.name}</h3><button class="btn icon small ghost" title="Close" onclick={close}><Icon name="x" size={16}/></button></header>
  <div class="way" role="progressbar" aria-label="Distance covered" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(journey.gone/total*100)}>
    <i style:width={Math.min(100,journey.gone/total*100)+'%'}></i>
  </div>
  <p class="state"><strong>{there?'Arrived'+(goal?' at '+goal:''):left===1?'1 day to go':left+' days to go'}</strong><span>{fmtDay(app.calendar,app.today)}</span></p>

  {#if !there}
    <div class="speeds" role="group" aria-label="Travel speed">
      {#each Object.entries(speeds) as [key,s]}<button aria-pressed={speed===key} title={s.note||undefined} onclick={()=>speed=key as Speed}>{s.name}</button>{/each}
    </div>
    {#if speeds[speed].note}<small>{speeds[speed].note}</small>{/if}
    <label class="tick"><input type="checkbox" checked={kit.on} onchange={e=>change({on:e.currentTarget.checked})}/>Track food and getting lost</label>
    {#if kit.on}
      <div class="supplies">
        <label>Rations<input class="input" type="number" min="0" value={kit.food} onchange={e=>change({food:count(e,0)})}/></label>
        <label>Travellers<input class="input" type="number" min="1" value={kit.mouths} onchange={e=>change({mouths:count(e,1)})}/></label>
        <strong class:low={foodDays(kit)<left}>{foodDays(kit)===1?'1 day of food':foodDays(kit)+' days of food'}</strong>
      </div>
      <div class="jobs">
        {#each Object.entries(jobs) as [role,job]}
          <label for={'job-'+role} title={job.note}>{job.name}</label>
          <input id={'job-'+role} class="input" list="travel-crew" placeholder="Unassigned" value={kit.jobs[role as Role]?.who??''} onchange={e=>give(role as Role,{who:e.currentTarget.value.trim()||undefined})}/>
          <input class="input" type="number" min="-20" max="30" placeholder="+0" aria-label={job.name+' bonus'} title="Bonus to the d20" value={kit.jobs[role as Role]?.bonus} onchange={e=>give(role as Role,{bonus:Number.isFinite(e.currentTarget.valueAsNumber)?e.currentTarget.valueAsNumber:undefined})}/>
        {/each}
        <datalist id="travel-crew">{#each crew as who}<option value={who}></option>{/each}</datalist>
      </div>
    {/if}
    <button class="btn primary go" disabled={busy||!scale} onclick={travel}>Travel for a day</button>
  {/if}

  <ol>
    {#each journey.days.toReversed() as d (d.day)}
      <li>
        <h4>Day {d.day}<small>{date(d.date)}</small></h4>
        {#if d.weather}<button class="weather" title="Roll the weather again" onclick={()=>again(d.day-1,'weather')}>{d.weather}</button>{/if}
        {#if d.passed?.some(name)}<p>Passed {d.passed.map(name).filter(Boolean).join(', ')}</p>{/if}
        {#if d.way}<p class:bad={d.way.lost} title={sum(d.way.test)}>{lostText(d.way)}</p>{/if}
        {#if d.road}{@render check('On the way',d.road,d.day-1,'road')}{/if}
        {#if d.night}{@render check('At night',d.night,d.day-1,'night')}{/if}
        {#if d.meal}<p class:bad={d.meal.short} title={d.meal.test&&sum(d.meal.test)}>{mealText(d.meal)}</p>{/if}
      </li>
    {:else}<li class="none">Each day moves the party along the way, turns the calendar, and rolls the weather and encounters from your tables.</li>{/each}
  </ol>
  <footer>
    {#if journey.days.length}<button class="btn small" disabled={busy} onclick={back}>Take back a day</button>
      <button class="btn small" onclick={copy}>Copy log</button>{/if}
    <button class="btn small ghost" disabled={busy} onclick={()=>sure||!journey.days.length?end():sure=true}>{sure?'Really clear the log?':there?'Finish':'End journey'}</button>
  </footer>
</section>

<style>
  .journey{display:grid;grid-template-columns:minmax(0,1fr);gap:9px;font:14px/1.45 var(--font-ui)}
  header,.state,footer{display:flex;align-items:center;gap:8px}
  header{justify-content:space-between;align-items:start}
  h3{margin:0;font-size:22px;line-height:1.2;overflow-wrap:anywhere}
  .way{height:7px;border-radius:9px;background:color-mix(in srgb,var(--ink) 14%,transparent);overflow:hidden}
  .way i{display:block;height:100%;background:var(--accent);transition:width .4s}
  .state{margin:0;justify-content:space-between;flex-wrap:wrap}
  .state strong{font:600 17px var(--font-display)}
  .state span,small{color:var(--ink-2);font-size:13px}
  .speeds{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid var(--line-strong);border-radius:6px;overflow:hidden}
  .speeds button{padding:6px;color:var(--ink)}
  .speeds button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
  .go{justify-content:center;font-size:15px;padding-block:9px;height:auto}
  ol{list-style:none;margin:4px 0 0;padding:0}
  li{padding:10px 0;border-top:1px solid var(--line);display:grid;gap:5px}
  .none{color:var(--ink-2)}
  h4{margin:0;font:600 18px var(--font-display);display:flex;justify-content:space-between;align-items:baseline;gap:8px}
  h4 small{font-family:var(--font-ui);font-weight:400}
  p{margin:0;color:var(--ink-2)}
  .tick{display:flex;align-items:center;gap:8px;cursor:pointer}
  .tick input{accent-color:var(--accent)}
  .supplies{display:grid;grid-template-columns:1fr 1fr 1.2fr;gap:8px;align-items:end}
  .supplies label{display:grid;gap:3px;color:var(--ink-2);font-size:13px}
  .supplies strong{font:600 14px var(--font-ui);padding-bottom:6px}
  .supplies .input,.jobs .input{height:30px;padding:0 8px;min-width:0;font-size:14px}
  .low,.bad{color:var(--danger)}
  .jobs{display:grid;grid-template-columns:auto minmax(0,1fr) 62px;gap:6px 8px;align-items:center}
  .weather{text-align:left;font-style:italic;color:var(--ink)}
  .weather:hover{text-decoration:underline}
  .check{display:flex;align-items:start;gap:10px}
  .die{flex:none;width:28px;height:30px;display:grid;place-items:center;font:650 13px var(--font-ui);color:var(--ink);background:color-mix(in srgb,var(--ink) 13%,transparent);clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)}
  .met .die{background:var(--danger);color:var(--on-art)}
  .what{flex:1;min-width:0;color:var(--ink-2);overflow-wrap:anywhere}
  .met .what{color:var(--ink);font-weight:550}
  .what small{display:block;font-weight:400}
  .check button{flex:none;color:var(--accent);font-size:13px;padding:2px}
  .check button:hover{text-decoration:underline}
  footer{flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--line)}
</style>

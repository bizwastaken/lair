<script lang="ts">
  // What the picked part of a wall can become. It stands beside that part, and inside the screen.
  import Icon from '../../lib/components/Icon.svelte';
  import type {WallKind} from './wallEdit';
  let {x,y,upright,room,left,kind,turn,curve,settings,remove}:{x:number;y:number;/** The wall runs up and down, so this stands to its right. */ upright:boolean;room:{w:number;h:number};/** Room the tools take on the left. */ left:number;/** Nothing when the part is a mix. */ kind?:WallKind;
    turn:(kind:WallKind)=>void;curve:()=>void;settings?:()=>void;remove:()=>void}=$props();
  const kinds:[WallKind,string,string][]=[['wall','Wall','minus'],['door','Door','door-closed'],['window','Window','grid-2x2']];
  let w=$state(0),h=$state(0);
  const gap=24,within=(v:number,low:number,high:number)=>Math.max(low,Math.min(high,v));
  // Beside or above the wall, on the other side when there is no room, and clear of the bar at the bottom.
  const at=$derived({
    x:within(upright?(x+gap+w>room.w-8?x-gap-w:x+gap):x-w/2,left,room.w-w-8),
    y:within(upright?y-h/2:y-gap-h<8?y+gap:y-gap-h,8,room.h-h-120),
  });
</script>
<div class="part" role="group" aria-label="Picked part" bind:offsetWidth={w} bind:offsetHeight={h} style:transform={`translate(${Math.round(at.x)}px,${Math.round(at.y)}px)`} style:visibility={w?undefined:'hidden'}>
  {#each kinds as [id,name,icon]}<button aria-pressed={kind===id} onclick={()=>turn(id)}><Icon name={icon} size={16}/>{name}</button>{/each}
  <i></i>
  <button class="small" title="Curve" aria-label="Curve" onclick={curve}><Icon name="spline" size={16}/></button>
  {#if settings}<button class="small" title="Settings" aria-label="Settings" onclick={settings}><Icon name="sliders-horizontal" size={16}/></button>{/if}
  <button class="small remove" title="Remove (Delete)" aria-label="Remove" onclick={remove}><Icon name="trash-2" size={16}/></button>
</div>
<style>
.part{position:absolute;z-index:3;left:0;top:0;display:flex;align-items:center;gap:2px;padding:4px;width:max-content;background:color-mix(in srgb,var(--bg-raised) 90%,transparent);backdrop-filter:blur(10px) saturate(1.3);border:1px solid color-mix(in srgb,var(--ink) 16%,transparent);border-radius:11px;box-shadow:0 5px 18px #0004;font:13px var(--font-ui);color:var(--ink)}
button{font:inherit;color:inherit;display:flex;align-items:center;gap:7px;height:32px;padding:0 10px;border-radius:7px}
button:hover{background:color-mix(in srgb,var(--ink) 9%,transparent)}
button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
.small{padding:0 8px;color:var(--ink-2)}
.small:hover{color:var(--ink)}
.remove:hover{color:var(--danger)}
i{width:1px;height:20px;margin:0 4px;background:var(--line-strong)}
</style>

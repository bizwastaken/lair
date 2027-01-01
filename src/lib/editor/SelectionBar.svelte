<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import {tones,highlights} from '../noteHighlights';
  import {calloutBlocks} from '../callouts';
  import {format,type Action,type Style} from './format';
  import type {EditorState} from '@codemirror/state';

  let {state:editor,apply,pick}:{state:EditorState;apply:(action:Action)=>void;pick:(kind:'link'|'callout',anchor:DOMRect)=>void}=$props();
  const controls:[Style,string,string][]=[
    ['bold','bold','Bold'],['italic','italic','Italic'],['link','link','Page link'],
    ['heading','heading-2','Section heading'],['task','list-checks','Checklist']
  ];
  const actions=$derived(controls.map(([id,icon,label])=>({
    id,icon,label,edit:format(editor.doc,editor.selection.main,id)
  })));
  let palette=$state(false);
  const highlight=$derived(format(editor.doc,editor.selection.main,'highlight'));
  const colour=$derived(highlight?.removing?highlights(editor.sliceDoc(highlight.from,highlight.to)).next().value?.tone:'gold');
  const label=$derived(highlight?.removing?'Remove highlight':'Highlight');
  const canQuote=$derived(!!format(editor.doc,editor.selection.main,{callout:calloutBlocks[0].text}));
</script>

<div role="group" aria-label="Format selection">
  {#if palette}
    <button title="Back to formatting" aria-label="Back to formatting" onclick={()=>palette=false}><Icon name="chevron-left" size={15}/></button>
    {#each tones as tone}
      {@const name=highlight?.removing&&colour===tone?'Remove highlight':'Highlight in '+tone}
      <button title={name} aria-label={name} aria-pressed={!!highlight?.removing&&colour===tone}
        onclick={()=>apply({highlight:tone})}><span class={'swatch tone-'+tone}></span></button>
    {/each}
    {#if highlight?.removing}<button class="call" onclick={()=>apply('highlight')}>Clear</button>{/if}
  {:else}
  {#each actions as action}
    {#if action.id==='link'}
      <button class={'marker tone-'+colour} title={label+' (Ctrl+Shift+H)'} aria-label={label}
        disabled={!highlight} onclick={()=>apply('highlight')}><Icon name="highlighter" size={15}/></button>
      <button class="choose" title="Highlight colour" aria-label="Highlight colour" disabled={!highlight}
        onclick={()=>palette=true}><Icon name="chevron-down" size={12}/></button>
    {/if}
    <button aria-label={action.label} title={action.label} aria-pressed={!!action.edit?.removing}
      disabled={!action.edit} onclick={e=>action.id==='link'&&!action.edit?.removing?pick('link',e.currentTarget.getBoundingClientRect()):apply(action.id)}><Icon name={action.icon} size={15}/></button>
  {/each}
  <button class="call" title="Turn selected lines into a callout" disabled={!canQuote} onclick={e=>pick('callout',e.currentTarget.getBoundingClientRect())}>
    <Icon name="message-square" size={14}/>Callout<Icon name="chevron-down" size={12}/>
  </button>
  {/if}
</div>

<style>
  div{display:flex;align-items:center;padding:4px;gap:2px;color:var(--ink);font:500 13px var(--font-ui)}
  button{height:29px;min-width:29px;display:flex;align-items:center;justify-content:center;border-radius:var(--radius-sm);gap:5px}
  button:hover:enabled{background:var(--accent-soft);color:var(--accent)}
  button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
  button:disabled{opacity:.35;cursor:default}
  .marker{position:relative;padding-bottom:4px}
  .marker::after{content:'';position:absolute;bottom:3px;width:17px;height:3px;background:var(--marker)}
  .choose{min-width:18px;margin-left:-4px}
  .swatch{width:17px;height:17px;border-radius:50%;background:var(--marker);border:1px solid var(--line-strong)}
  .call{padding:0 7px;margin-left:3px;border-left:1px solid var(--line-strong)}
</style>

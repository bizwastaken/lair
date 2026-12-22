<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import {calloutBlocks} from '../callouts';
  import {format,type Action,type Style} from './format';
  import type {EditorState} from '@codemirror/state';

  let {state,apply,pick}:{state:EditorState;apply:(action:Action)=>void;pick:(kind:'link'|'callout',anchor:DOMRect)=>void}=$props();
  const controls:[Style,string,string][]=[
    ['bold','bold','Bold'],['italic','italic','Italic'],['link','link','Page link'],
    ['heading','heading-2','Section heading'],['task','list-checks','Checklist']
  ];
  const actions=$derived(controls.map(([id,icon,label])=>({
    id,icon,label,edit:format(state.doc,state.selection.main,id)
  })));
  const canQuote=$derived(!!format(state.doc,state.selection.main,{callout:calloutBlocks[0].text}));
</script>

<div role="group" aria-label="Format selection">
  {#each actions as action}
    <button aria-label={action.label} title={action.label} aria-pressed={!!action.edit?.removing}
      disabled={!action.edit} onclick={e=>action.id==='link'&&!action.edit?.removing?pick('link',e.currentTarget.getBoundingClientRect()):apply(action.id)}><Icon name={action.icon} size={15}/></button>
  {/each}
  <button class="call" title="Turn selected lines into a callout" disabled={!canQuote} onclick={e=>pick('callout',e.currentTarget.getBoundingClientRect())}>
    <Icon name="message-square" size={14}/>Callout<Icon name="chevron-down" size={12}/>
  </button>
</div>

<style>
  div{display:flex;align-items:center;padding:4px;gap:2px;color:var(--ink);font:500 13px var(--font-ui)}
  button{height:29px;min-width:29px;display:flex;align-items:center;justify-content:center;border-radius:var(--radius-sm);gap:5px}
  button:hover:enabled{background:var(--accent-soft);color:var(--accent)}
  button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
  button:disabled{opacity:.35;cursor:default}
  .call{padding:0 7px;margin-left:3px;border-left:1px solid var(--line-strong)}
</style>

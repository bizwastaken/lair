<script lang="ts">
  // Guided writing: one box per section, with the template's prompt shown as
  // italic placeholder text until the section has been written.
  import { joinSections, splitSections, type Section } from '../templates';
  import BodyEditor from './BodyEditor.svelte';

  let { value = $bindable(''), oninput }: { value?: string; oninput?: () => void } = $props();

  let sections = $state<Section[]>(splitSections(value));
  let last = value;
  $effect(() => {
    // Re-split only when the body changed from outside (for example a template swap).
    if (value !== last) {
      sections = splitSections(value);
      last = value;
    }
  });

  function changed() {
    value = joinSections($state.snapshot(sections) as Section[]);
    last = value;
    oninput?.();
  }

  const level = (h: string) => (h.match(/^#+/)?.[0].length ?? 2);
  const text = (h: string) => h.replace(/^#+\s*/, '');
</script>

<div class="guided">
  {#each sections as s, i}
    {#if s.heading || s.content || i === 0}
      <section class="sec" class:intro={!s.heading}>
        {#if s.heading}
          <div class="h display" class:h1={level(s.heading) === 1} class:h3={level(s.heading) === 3}>{text(s.heading)}</div>
        {/if}
        <BodyEditor
          compact
          bind:value={s.content}
          oninput={changed}
          placeholder={s.prompt || (s.heading ? 'Write here…' : 'Opening lines (optional)')}
        />
      </section>
    {/if}
  {/each}
</div>

<style>
  .guided {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-bottom: 80px;
  }
  .sec {
    padding: 4px 0 8px;
    border-bottom: 1px solid var(--line);
  }
  .sec:last-child {
    border-bottom: 0;
  }
  .intro {
    border-bottom: 0;
  }
  .h {
    font-size: 24px;
    font-weight: 600;
    margin: 8px 0 2px;
    color: var(--ink);
  }
  .h1 {
    font-size: 30px;
  }
  .h3 {
    font-size: 19px;
  }
</style>

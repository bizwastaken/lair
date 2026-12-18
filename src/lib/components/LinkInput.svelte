<script lang="ts">
  // A text box that suggests page titles and stores the value as [[Title]].
  import { app } from '../store.svelte';
  import { asLink, linkTitle } from '../links';

  let {
    value = $bindable(),
    placeholder = '',
    typeId = '',
    onchange,
  }: { value?: string; placeholder?: string; typeId?: string; onchange?: () => void } = $props();

  let text = $state(linkTitle(value ?? ''));
  let open = $state(false);
  let index = $state(0);

  $effect(() => {
    text = linkTitle(value ?? '');
  });

  const matches = $derived(
    text.trim()
      ? app.pages
          .filter((p) => (!typeId || p.type_id === typeId) && p.title.toLowerCase().includes(text.trim().toLowerCase()))
          .slice(0, 6)
      : [],
  );

  function commit(title: string) {
    text = title;
    value = asLink(title.trim());
    open = false;
    onchange?.();
  }

  function key(e: KeyboardEvent) {
    if (!open || !matches.length) {
      if (e.key === 'Enter') commit(text);
      return;
    }
    if (e.key === 'ArrowDown') (index = (index + 1) % matches.length), e.preventDefault();
    else if (e.key === 'ArrowUp') (index = (index - 1 + matches.length) % matches.length), e.preventDefault();
    else if (e.key === 'Enter') (commit(matches[index].title), e.preventDefault());
    else if (e.key === 'Escape') open = false;
  }
</script>

<div class="wrap">
  <input
    class="input"
    {placeholder}
    bind:value={text}
    oninput={() => ((open = true), (index = 0))}
    onkeydown={key}
    onblur={() => setTimeout(() => commit(text), 120)}
  />
  {#if open && matches.length}
    <div class="menu glass">
      {#each matches as m, i (m.id)}
        {@const t = app.typeById.get(m.type_id)}
        <button class:on={i === index} onmousedown={(e) => (e.preventDefault(), commit(m.title))}>
          <span class="dot" style:background={t?.color}></span>{m.title}
          <span class="muted">{t?.name}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .wrap {
    position: relative;
  }
  .menu {
    position: absolute;
    z-index: 20;
    top: calc(100% + 4px);
    left: 0;
    right: 0;
    padding: 4px;
    background: var(--glass-strong);
    box-shadow: var(--shadow);
  }
  .menu button {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 6px 8px;
    border-radius: 6px;
    text-align: left;
    font-size: 13px;
  }
  .menu button.on,
  .menu button:hover {
    background: color-mix(in srgb, var(--ink) 7%, transparent);
  }
  .menu .muted {
    margin-left: auto;
    font-size: 11px;
  }
  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
  }
</style>

<script lang="ts">
  // The right-click menu: the wheel's frosted glass in the shape of an ordinary menu.
  // It is a popover so that it shows above other popovers, such as the Modules panel.
  // It opens out of the pointer, and a soft highlight follows the mouse or arrow keys.
  import { tick } from 'svelte';
  import { fade } from 'svelte/transition';
  import { menu, closeMenu, type MenuItem } from '../contextmenu.svelte';
  import { beside, byLetter, flyout, step } from '../menu';
  import { app } from '../store.svelte';
  import Icon from './Icon.svelte';

  let { pane }: { pane?: string } = $props();
  const open = $derived(menu.open?.pane === pane ? menu.open : null);
  let asking = $state.raw<MenuItem | null>(null);
  /** The row whose own menu is showing, and where that row is. */
  let branch = $state.raw<{ item: MenuItem; row: DOMRect } | null>(null);
  /** The lit row in the first menu and in the one beside it. */
  let lit = $state([-1, -1]);
  const panels: (HTMLElement | undefined)[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  const quiet = () => app.prefs.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ticked = (it: MenuItem) => (typeof it.on === 'function' ? it.on() : it.on);
  /** Everything that can be chosen, in the order the arrow keys go through it. */
  const flat = (items: MenuItem[]) => items.flatMap((it) => it.quick ?? (it.label ? [it] : []));
  const level = $derived(branch && lit[1] >= 0 ? 1 : 0);
  const rows = $derived([flat(open?.items ?? []), flat(branch?.item.sub ?? [])]);

  $effect(() => {
    void menu.open;
    asking = null;
    branch = null;
    lit = [-1, -1];
    return () => clearTimeout(timer);
  });

  /** Rows can only be measured once the menu shows, and the highlight inside it gets here first. */
  const show = (el: HTMLElement) => { if (!el.matches(':popover-open')) el.showPopover(); };

  /** Put a menu where it fits, measured before it is seen. */
  function place(depth: number, x: number, y: number) {
    return (el: HTMLElement) => {
      panels[depth] = el;
      show(el);
      const win = el.ownerDocument.defaultView!, room = { w: win.innerWidth, h: win.innerHeight };
      const size = { w: el.offsetWidth, h: el.offsetHeight }, row = branch?.row;
      const at = depth && row ? flyout({ x: row.left, y: row.top, w: row.width, h: row.height }, size, room) : beside({ x, y }, size, room);
      el.style.left = at.x + 'px';
      el.style.top = at.y + 'px';
      el.style.transformOrigin = at.from;
    };
  }

  // Keys go to the menu while it is open. Text boxes keep their caret, so Paste knows where to go.
  function keys(el: HTMLElement) {
    const doc = el.ownerDocument, win = doc.defaultView!;
    const before = doc.activeElement as HTMLElement | null;
    const typing = !!before?.closest('input, textarea, select, [contenteditable]');
    if (!typing) el.focus({ preventScroll: true });
    win.addEventListener('keydown', onKey, true);
    return () => {
      win.removeEventListener('keydown', onKey, true);
      if (!typing && el.contains(doc.activeElement) && before?.isConnected) before.focus({ preventScroll: true });
    };
  }

  function light(depth: number, i: number) {
    lit = depth ? [lit[0], i] : [i, -1];
    void tick().then(() => panels[depth]?.querySelector('.lit')?.scrollIntoView({ block: 'nearest' }));
  }
  function unfold(it: MenuItem, byKey = false) {
    const row = panels[0]?.querySelector(`[data-row="${rows[0].indexOf(it)}"]`)?.getBoundingClientRect();
    if (!row) return;
    if (branch?.item !== it) branch = { item: it, row };
    if (byKey) light(1, step(flat(it.sub!).map((s) => !s.disabled), -1, 1));
  }

  function onKey(e: KeyboardEvent) {
    if (!open) return;
    const list = rows[level], at = lit[level], it = list[at];
    const go = (by: 1 | -1, from = at) => {
      if (!level) branch = null;
      light(level, step(list.map((r) => !r.disabled), from, by));
    };
    const inRow = !level && open.items.some((r) => it && r.quick?.includes(it));
    if (e.key === 'Escape') closeMenu();
    else if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) go(1);
    else if (e.key === 'ArrowUp' || e.key === 'Tab') go(-1);
    else if (e.key === 'Home') go(1, -1);
    else if (e.key === 'End') go(-1, 0);
    else if (e.key === 'ArrowRight') { if (it?.sub) unfold(it, true); else if (inRow) go(1); }
    else if (e.key === 'ArrowLeft') { if (level) { branch = null; lit = [lit[0], -1]; } else if (inRow) go(-1); }
    else if (e.key === 'Enter' || e.key === ' ') { if (it) void choose(it, true); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const i = byLetter(list.map((r) => (r.disabled ? undefined : r.label)), at, e.key);
      if (i >= 0) { if (!level) branch = null; light(level, i); }
    } else {
      // A shortcut still works, and puts the menu away.
      if (!['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) closeMenu();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  }

  /** Lit by the mouse. A short wait before swapping menus, so the pointer can cross other rows on its way over. */
  function point(depth: number, i: number, it: MenuItem) {
    clearTimeout(timer);
    if (depth) { lit = [lit[0], i]; return; }
    const swap = () => {
      lit = [i, -1];
      if (it.sub && !it.disabled) unfold(it);
      else branch = null;
    };
    if (branch && branch.item !== it) timer = setTimeout(swap, 160);
    else {
      lit = [i, -1];
      if (it.sub && !it.disabled) timer = setTimeout(swap, 90);
    }
  }

  async function choose(it: MenuItem, byKey = false) {
    if (it.disabled) return;
    clearTimeout(timer);
    if (it.sub) return unfold(it, byKey);
    if (it.confirm && asking !== it) return void (asking = it);
    if (!it.keep) closeMenu();
    await it.run?.();
  }

  /** The highlight, laid under the lit row so it can glide from one to the next. */
  function glide(depth: number, i: number) {
    return (el: HTMLElement) => {
      if (el.parentElement) show(el.parentElement);
      const row = el.parentElement?.querySelector<HTMLElement>(`[data-row="${i}"]`);
      if (!row) return;
      let x = 0, y = 0;
      for (let at: HTMLElement | null = row; at && at !== el.parentElement; at = at.offsetParent as HTMLElement | null) { x += at.offsetLeft; y += at.offsetTop; }
      el.style.cssText = `left:${x}px;top:${y}px;width:${row.offsetWidth}px;height:${row.offsetHeight}px`;
    };
  }
</script>

<svelte:window onblur={closeMenu} onresize={closeMenu} />

{#snippet body(items: MenuItem[], depth: number)}
  {@const list = rows[depth]}
  {@const on = lit[depth]}
  {@const pictures = items.some((it) => it.label && (it.icon || it.on !== undefined))}
  {#if on >= 0 && list[on]}<i class="glow" class:danger={list[on].danger} {@attach glide(depth, on)}></i>{/if}
  {#each items as it, n}
    {#if it.sep}
      <div class="sep" role="separator"></div>
    {:else if it.head}
      <header style:--n={n}>{#if it.icon}<Icon name={it.icon} size={15} />{/if}<strong>{it.head}</strong>{#if it.hint}<small>{it.hint}</small>{/if}</header>
    {:else if it.quick}
      <div class="quick" role="group" style:--n={n}>
        {#each it.quick as q}
          {@const i = list.indexOf(q)}
          <button role="menuitem" tabindex="-1" data-row={i} class:lit={on === i} disabled={q.disabled}
            onpointerenter={() => !q.disabled && point(depth, i, q)} onclick={() => choose(q)}>
            <Icon name={q.icon ?? 'file-text'} size={16} /><span>{q.label}</span>
          </button>
        {/each}
      </div>
    {:else if it.colours}
      <div class="colours" role="group" aria-label="Colour" style:--n={n}>
        {#each it.colours as c}
          <button role="menuitemradio" tabindex="-1" aria-checked={c.on} aria-label={c.label} title={c.label} class:none={!c.value} class:on={c.on} style:--s={c.colour}
            onclick={() => { closeMenu(); it.pick?.(c.value); }}></button>
        {/each}
      </div>
    {:else}
      {@const i = list.indexOf(it)}
      {@const tick = ticked(it)}
      <button class="row" role={it.on === undefined ? 'menuitem' : 'menuitemcheckbox'} tabindex="-1" data-row={i} style:--n={n}
        aria-checked={it.on === undefined ? undefined : !!tick} aria-haspopup={it.sub ? 'menu' : undefined} aria-expanded={it.sub ? branch?.item === it : undefined}
        class:lit={on === i} class:danger={it.danger} class:asking={asking === it} disabled={it.disabled}
        onpointerenter={() => !it.disabled && point(depth, i, it)} onclick={() => choose(it)}>
        {#if pictures}<span class="ic" class:tick>{#if tick}<Icon name="check" size={15} stroke={2.4} />{:else if it.icon}<Icon name={it.icon} size={15} />{/if}</span>{/if}
        <span class="lb">{asking === it ? 'Click again to confirm' : it.label}</span>
        {#if it.hint && asking !== it}<span class="hint">{it.hint}</span>{/if}
        {#if it.sub}<span class="more"><Icon name="chevron-right" size={14} /></span>{/if}
      </button>
    {/if}
  {/each}
{/snippet}

{#if open}
  <!-- Gone at once, so a right-click elsewhere opens the menu for that spot. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="scrim" popover="manual" {@attach (el) => el.showPopover()} onpointerdown={closeMenu} oncontextmenu={(e) => (e.preventDefault(), closeMenu())}></div>
{/if}
{#key open}
  {#if open}
    <div class="ctx" popover="manual" role="menu" tabindex="-1" onmousedown={(e) => e.preventDefault()} oncontextmenu={(e) => (e.preventDefault(), e.stopPropagation())}
      onpointerleave={() => { if (!branch) lit = [-1, -1]; clearTimeout(timer); }} out:fade={{ duration: quiet() ? 0 : 90 }}
      {@attach place(0, open.x, open.y)} {@attach keys}>
      {@render body(open.items, 0)}
    </div>
    <!-- Beside the first menu, not inside it: glass within glass doesn't blur. -->
    {#key branch}
      {#if branch?.item.sub}
        <div class="ctx" popover="manual" role="menu" tabindex="-1" aria-label={branch.item.label} onmousedown={(e) => e.preventDefault()} oncontextmenu={(e) => (e.preventDefault(), e.stopPropagation())}
          onpointerenter={() => clearTimeout(timer)} {@attach place(1, 0, 0)}>
          {@render body(branch.item.sub, 1)}
        </div>
      {/if}
    {/key}
  {/if}
{/key}

<style>
  .scrim {
    position: fixed;
    inset: 0;
    width: auto;
    height: auto;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    z-index: 900;
  }
  .ctx {
    position: fixed;
    z-index: 901;
    inset: auto;
    margin: 0;
    min-width: 214px;
    max-width: min(320px, calc(100vw - 16px));
    max-height: calc(100vh - 16px);
    overflow: hidden auto;
    overscroll-behavior: contain;
    padding: 5px;
    background: var(--frost);
    backdrop-filter: var(--frost-blur);
    border: 1px solid var(--frost-line);
    border-radius: var(--frost-radius);
    box-shadow: var(--frost-shadow);
    font: 500 13px/1.35 var(--font-ui);
    color: var(--ink);
    outline: 0;
    user-select: none;
    animation: unfold 0.17s var(--frost-ease);
  }
  @keyframes unfold {
    from { opacity: 0; scale: 0.9; }
  }
  /* Rows settle just behind the menu, top to bottom. */
  header, .quick, .colours, .row {
    position: relative;
    animation: settle 0.2s var(--frost-ease) backwards;
    animation-delay: calc(min(var(--n), 9) * 11ms);
  }
  @keyframes settle {
    from { opacity: 0; translate: 0 -5px; }
  }
  header {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 5px 9px 7px;
    margin-bottom: 4px;
    border-bottom: 1px solid var(--frost-line);
  }
  header :global(svg) { flex: none; color: var(--accent); }
  header strong {
    flex: 1;
    min-width: 0;
    font: 600 15px/1.2 var(--font-display);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  header small { flex: none; max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; color: var(--ink-2); }
  button { color: inherit; font: inherit; }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 6px 9px;
    border-radius: 7px;
    text-align: left;
  }
  .glow {
    position: absolute;
    border-radius: 7px;
    background: color-mix(in srgb, var(--accent) 17%, transparent);
    transition: top 0.13s var(--frost-ease), left 0.13s var(--frost-ease), width 0.13s var(--frost-ease), height 0.13s var(--frost-ease);
    pointer-events: none;
    animation: glow 0.1s ease-out;
  }
  .glow.danger { background: color-mix(in srgb, var(--danger) 17%, transparent); }
  @keyframes glow {
    from { opacity: 0; }
  }
  .row, .quick button { transition: color 0.1s; }
  /* The words keep their colour on the soft highlight; the picture takes the accent. */
  .lit :is(.ic, .more), .quick .lit :global(svg) { color: var(--accent); }
  .row.danger { color: var(--danger); }
  .row:disabled, .quick button:disabled { opacity: 0.42; cursor: default; }
  .asking::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 7px;
    box-shadow: inset 0 0 0 1.5px var(--danger);
    animation: ask 0.35s var(--frost-ease);
  }
  @keyframes ask {
    from { scale: 1.05 1.3; opacity: 0; }
  }
  .ic {
    flex: none;
    width: 16px;
    display: grid;
    place-items: center;
    color: var(--ink-2);
  }
  .ic.tick { color: var(--accent); }
  .row.danger .ic { color: inherit; }
  .lb {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .hint {
    flex: none;
    max-width: 130px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11.5px;
    color: var(--ink-2);
  }
  .more { flex: none; display: grid; margin-right: -3px; color: var(--ink-2); }
  .quick { display: flex; gap: 2px; }
  /* As wide as its words, so the highlight never touches them. */
  .quick button {
    flex: 1 0 auto;
    min-width: 56px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 7px 10px 6px;
    border-radius: 7px;
    font-size: 11.5px;
    white-space: nowrap;
  }
  .colours { display: flex; gap: 7px; padding: 6px 9px; }
  .colours button {
    width: 19px;
    height: 19px;
    border-radius: 50%;
    background: var(--s);
    box-shadow: inset 0 0 0 1px #0003;
    transition: scale 0.12s var(--frost-ease);
  }
  .colours button:hover { scale: 1.22; }
  .colours .none { background: linear-gradient(135deg, transparent 46%, var(--danger) 46% 54%, transparent 54%); box-shadow: inset 0 0 0 1px var(--ink-3); }
  .colours .on { outline: 2px solid var(--ink); outline-offset: 2px; }
  .sep {
    height: 1px;
    margin: 4px 9px;
    background: var(--frost-line);
  }
  @media (prefers-reduced-motion: reduce) {
    .ctx, header, .quick, .colours, .row, .glow, .asking::before { animation: none; transition: none; }
  }
</style>

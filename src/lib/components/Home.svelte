<script lang="ts">
  import { app } from '../store.svelte';
  import Icon from './Icon.svelte';

  const hour = new Date().getHours();
  const greeting = hour < 5 ? 'Late night in' : hour < 12 ? 'Good morning in' : hour < 18 ? 'Good afternoon in' : 'Good evening in';

  // The starter path checks what already exists, so there is nothing to tick off by hand.
  const path = $derived([
    {
      label: 'Create your first 3 places or factions',
      done: app.pages.filter((p) => p.type_id === 'location' || p.type_id === 'faction').length >= 3,
      icon: 'map-pin',
      act: () => app.newPage('location'),
    },
    {
      label: 'Add a character',
      done: app.pages.some((p) => p.type_id === 'character'),
      icon: 'user-round',
      act: () => app.newPage('character'),
    },
    {
      label: 'Give a page a banner image',
      done: app.pages.some((p) => !!p.banner),
      icon: 'image',
      act: () => app.recent[0] && app.go({ name: 'page', id: app.recent[0].id, edit: true }),
    },
    {
      label: "Set your world's backdrop",
      done: !!app.settings.backdrop,
      icon: 'sparkles',
      act: () => app.go({ name: 'settings', tab: 'look' }),
    },
  ]);
  const pathDone = $derived(path.filter((s) => s.done).length);

  const typeCounts = $derived(
    app.types.map((t) => ({ t, n: app.pages.filter((p) => p.type_id === t.id).length })).filter((x) => x.n > 0),
  );

  function ago(ms: number) {
    const s = (Date.now() - ms) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return `${Math.floor(s / 86400)} d ago`;
  }
</script>

<div class="home fade-in">
  <header>
    <div class="greet">{greeting}</div>
    <h1>{app.settings.name}</h1>
    {#if typeCounts.length}
      <div class="counts">
        {#each typeCounts as { t, n }}
          <button class="chip" onclick={() => app.go({ name: 'type', id: t.id })}>
            <span style:color={t.color}><Icon name={t.icon} size={13} /></span>
            {n} {n === 1 ? t.name : t.plural}
          </button>
        {/each}
      </div>
    {/if}
  </header>

  <div class="grid">
    {#if pathDone < path.length}
      <section class="card glass path">
        <div class="card-head">
          <Icon name="feather" size={15} />
          <span>The Worldbuilder's Path</span>
          <span class="muted small">{pathDone} of {path.length}</span>
        </div>
        <div class="bar"><span style:width={`${(pathDone / path.length) * 100}%`}></span></div>
        {#each path as s}
          <button class="path-step" class:done={s.done} onclick={s.act} disabled={s.done}>
            <span class="step-icon"><Icon name={s.done ? 'check' : s.icon} size={14} /></span>
            {s.label}
            <span class="go"><Icon name="chevron-right" size={14} /></span>
          </button>
        {/each}
      </section>
    {/if}

    <section class="card glass recent">
      <div class="card-head">
        <Icon name="hourglass" size={15} />
        <span>Recently touched</span>
      </div>
      {#if app.recent.length}
        <div class="recent-grid">
          {#each app.recent as p (p.id)}
            {@const t = app.typeById.get(p.type_id)}
            <button class="tile" onclick={() => app.go({ name: 'page', id: p.id })}>
              <div class="tile-art" style:background-image={p.banner ? `url("${app.asset(p.banner)}")` : undefined} style:--c={t?.color}>
                {#if !p.banner}<Icon name={t?.icon ?? 'file-text'} size={22} stroke={1.4} />{/if}
              </div>
              <div class="tile-body">
                <div class="tile-title">{p.title}</div>
                <div class="tile-meta">{p.subtype || t?.name} · {ago(p.updated)}</div>
              </div>
            </button>
          {/each}
        </div>
      {:else}
        <div class="empty">
          <p>Nothing here yet. Start with a place, a person, or tonight's session.</p>
          <div class="quick">
            {#each app.types.slice(0, 5) as t}
              <button class="chip" onclick={() => app.newPage(t.id)}>
                <span style:color={t.color}><Icon name={t.icon} size={13} /></span>
                New {t.name}
              </button>
            {/each}
          </div>
        </div>
      {/if}
    </section>
  </div>
</div>

<style>
  .home {
    max-width: 1080px;
    margin: 0 auto;
    padding: 64px 40px 80px;
  }
  .greet {
    font-size: 12px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--ink-3);
  }
  h1 {
    margin: 6px 0 16px;
    font-size: 56px;
    font-weight: 500;
    color: #f6f0e1;
    text-shadow: 0 4px 40px rgba(0, 0, 0, 0.45);
  }
  .counts {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
  }
  .grid {
    display: grid;
    grid-template-columns: 340px 1fr;
    gap: 18px;
    margin-top: 36px;
    align-items: start;
  }
  .grid > .recent:only-child {
    grid-column: 1 / -1;
  }
  .card {
    padding: 16px;
  }
  .card-head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
    font-weight: 500;
    color: var(--ink-2);
  }
  .small {
    margin-left: auto;
    font-size: 12px;
  }
  .bar {
    height: 3px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.06);
    margin-bottom: 10px;
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width 0.6s ease;
  }
  .path-step {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 9px 8px;
    border-radius: 9px;
    text-align: left;
    color: var(--ink-2);
    font-size: 13px;
  }
  .path-step:hover {
    background: rgba(255, 255, 255, 0.04);
    color: var(--ink);
  }
  .path-step.done {
    color: var(--ink-4);
    text-decoration: line-through;
  }
  .step-icon {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.05);
    flex: none;
  }
  .done .step-icon {
    background: var(--accent-soft);
    color: var(--accent);
  }
  .go {
    margin-left: auto;
    color: var(--ink-4);
  }
  .recent-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 10px;
  }
  .tile {
    text-align: left;
    border-radius: 10px;
    overflow: hidden;
    border: 1px solid var(--line);
    background: rgba(0, 0, 0, 0.2);
    transition: all 0.18s ease;
  }
  .tile:hover {
    transform: translateY(-2px);
    border-color: var(--line-strong);
    box-shadow: var(--shadow);
  }
  .tile-art {
    height: 84px;
    display: grid;
    place-items: center;
    background-size: cover;
    background-position: center;
    background-color: color-mix(in srgb, var(--c, #555) 18%, transparent);
    color: color-mix(in srgb, var(--c, #aaa) 80%, white);
  }
  .tile-body {
    padding: 9px 11px 10px;
  }
  .tile-title {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tile-meta {
    font-size: 11.5px;
    color: var(--ink-3);
  }
  .empty p {
    margin: 0 0 12px;
    color: var(--ink-3);
  }
  .quick {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
  }
</style>

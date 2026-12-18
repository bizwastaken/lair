<script lang="ts">
  // Markdown body editor with [[link]] suggestions and a "/" block menu.
  import { app } from '../store.svelte';

  let {
    value = $bindable(''),
    oninput,
    placeholder = 'Write freely. Type [[ to link a page, or / at the start of a line for blocks.',
    compact = false,
  }: { value?: string; oninput?: () => void; placeholder?: string; compact?: boolean } = $props();

  let ta: HTMLTextAreaElement | undefined = $state();
  let menu = $state<null | { kind: 'link' | 'slash'; query: string; start: number; x: number; y: number }>(null);
  let index = $state(0);

  const BLOCKS = [
    { label: 'Heading', hint: 'Section title', text: '## ' },
    { label: 'Subheading', hint: 'Smaller title', text: '### ' },
    { label: 'Bullet list', hint: 'Simple list', text: '- ' },
    { label: 'Checklist', hint: 'Secrets and clues, to-dos', text: '- [ ] ' },
    { label: 'Secret', hint: 'DM-only, hidden from players', text: '> [!secret] Secret\n> ' },
    { label: 'Clue', hint: 'A clue to reveal', text: '> [!clue] Clue\n> ' },
    { label: 'Read-aloud', hint: 'Boxed text for the table', text: '> [!quote] Read aloud\n> ' },
    { label: 'Note', hint: 'Callout box', text: '> [!note] Note\n> ' },
    { label: 'Table', hint: 'Two-column table', text: '| | |\n| --- | --- |\n| | |\n' },
    { label: 'Divider', hint: 'Horizontal rule', text: '---\n' },
  ];

  const items = $derived.by(() => {
    if (!menu) return [];
    const q = menu.query.toLowerCase();
    if (menu.kind === 'slash') return BLOCKS.filter((b) => b.label.toLowerCase().includes(q)).map((b) => ({ ...b, id: b.label }));
    const pages = app.pages.filter((p) => p.title.toLowerCase().includes(q)).slice(0, 7);
    const list = pages.map((p) => ({ id: p.id, label: p.title, hint: app.typeById.get(p.type_id)?.name ?? '', text: p.title }));
    if (q && !pages.some((p) => p.title.toLowerCase() === q)) list.push({ id: '_new', label: menu.query, hint: 'New link', text: menu.query });
    return list;
  });

  /** Caret pixel position inside the textarea, via a hidden mirror element. */
  function caretXY(el: HTMLTextAreaElement, pos: number) {
    const div = document.createElement('div');
    const cs = getComputedStyle(el);
    for (const p of ['fontFamily', 'fontSize', 'lineHeight', 'padding', 'border', 'letterSpacing', 'whiteSpace', 'wordWrap', 'width', 'boxSizing'] as const)
      (div.style as unknown as Record<string, string>)[p] = cs[p] as string;
    div.style.position = 'absolute';
    div.style.visibility = 'hidden';
    div.style.whiteSpace = 'pre-wrap';
    div.textContent = el.value.slice(0, pos);
    const span = document.createElement('span');
    span.textContent = '​';
    div.appendChild(span);
    document.body.appendChild(div);
    const x = span.offsetLeft;
    const y = span.offsetTop - el.scrollTop + parseFloat(cs.lineHeight || '20');
    div.remove();
    return { x, y };
  }

  function detect() {
    if (!ta) return;
    const pos = ta.selectionStart;
    const before = value.slice(0, pos);
    const link = /\[\[([^\]\n]*)$/.exec(before);
    const slash = /(?:^|\n)\/([\w ]*)$/.exec(before);
    if (link) {
      const start = pos - link[1].length;
      menu = { kind: 'link', query: link[1], start, ...caretXY(ta, start) };
    } else if (slash) {
      const start = pos - slash[1].length - 1;
      menu = { kind: 'slash', query: slash[1], start, ...caretXY(ta, start) };
    } else menu = null;
    index = 0;
  }

  function apply(item: { text: string }) {
    if (!ta || !menu) return;
    const pos = ta.selectionStart;
    let insert: string;
    let start = menu.start;
    let end = pos;
    if (menu.kind === 'link') {
      const closes = value.slice(pos, pos + 2) === ']]';
      insert = item.text + ']]';
      if (closes) end = pos + 2;
    } else insert = item.text;
    value = value.slice(0, start) + insert + value.slice(end);
    const caret = start + insert.length;
    menu = null;
    oninput?.();
    requestAnimationFrame(() => {
      ta?.focus();
      ta?.setSelectionRange(caret, caret);
    });
  }

  function onKey(e: KeyboardEvent) {
    if (menu && items.length) {
      if (e.key === 'ArrowDown') return (index = (index + 1) % items.length), e.preventDefault();
      if (e.key === 'ArrowUp') return (index = (index - 1 + items.length) % items.length), e.preventDefault();
      if (e.key === 'Enter' || e.key === 'Tab') return apply(items[index]), e.preventDefault();
      if (e.key === 'Escape') return (menu = null), e.preventDefault();
    }
    // Keep list markers going on Enter, like Obsidian.
    if (e.key === 'Enter' && ta && !e.shiftKey) {
      const pos = ta.selectionStart;
      const line = value.slice(value.lastIndexOf('\n', pos - 1) + 1, pos);
      const m = /^(\s*)(- \[[ x]\] |- |\d+\. |> )/.exec(line);
      if (m) {
        e.preventDefault();
        if (line.trim() === m[2].trim()) {
          value = value.slice(0, pos - line.length) + value.slice(pos);
          oninput?.();
          return;
        }
        const marker = m[2].startsWith('- [') ? '- [ ] ' : /^\d+\./.test(m[2]) ? `${parseInt(m[2]) + 1}. ` : m[2];
        const ins = '\n' + m[1] + marker;
        value = value.slice(0, pos) + ins + value.slice(ta.selectionEnd);
        oninput?.();
        requestAnimationFrame(() => ta?.setSelectionRange(pos + ins.length, pos + ins.length));
      }
    }
  }

  function autosize() {
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = ta.scrollHeight + 'px';
  }
  $effect(() => {
    value;
    autosize();
  });
</script>

<div class="body-editor" class:compact>
  <textarea
    bind:this={ta}
    bind:value
    spellcheck="true"
    {placeholder}
    oninput={() => (detect(), oninput?.())}
    onkeydown={onKey}
    onclick={detect}
    onblur={() => setTimeout(() => (menu = null), 150)}
  ></textarea>
  {#if menu && items.length}
    <div class="menu glass" style:left={`${Math.min(menu.x, (ta?.clientWidth ?? 400) - 260)}px`} style:top={`${menu.y + 4}px`}>
      <div class="menu-head label">{menu.kind === 'link' ? 'Link to page' : 'Insert block'}</div>
      {#each items as it, i (it.id)}
        <button class:on={i === index} onmousedown={(e) => (e.preventDefault(), apply(it))}>
          <span>{it.label}</span><span class="hint">{it.hint}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .body-editor {
    position: relative;
  }
  textarea {
    display: block;
    width: 100%;
    min-height: 360px;
    resize: none;
    overflow: hidden;
    padding: 4px 0 120px;
    background: none;
    border: 0;
    outline: none;
    font-family: var(--font-ui);
    font-size: 15px;
    line-height: 1.75;
    color: var(--ink);
    caret-color: var(--accent);
    tab-size: 2;
  }
  textarea::placeholder {
    color: var(--ink-4);
  }
  .compact textarea {
    min-height: 0;
    padding: 2px 0 6px;
  }
  .compact textarea::placeholder {
    font-style: italic;
    color: var(--ink-3);
  }
  .menu {
    position: absolute;
    z-index: 30;
    width: 260px;
    padding: 4px;
    background: var(--glass-strong);
    box-shadow: var(--shadow);
  }
  .menu-head {
    padding: 6px 8px 4px;
    font-size: 10px;
  }
  .menu button {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
    padding: 7px 9px;
    border-radius: 6px;
    font-size: 13px;
    text-align: left;
  }
  .menu button.on,
  .menu button:hover {
    background: color-mix(in srgb, var(--ink) 8%, transparent);
  }
  .hint {
    color: var(--ink-3);
    font-size: 11.5px;
  }
</style>

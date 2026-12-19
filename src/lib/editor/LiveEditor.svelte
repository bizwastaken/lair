<script lang="ts">
  // The page body: always editable, Obsidian-style live preview.
  // Type [[ to link a page, / at the start of a line for blocks.
  import { onMount } from 'svelte';
  import { EditorState } from '@codemirror/state';
  import { EditorView, keymap, placeholder as ph, drawSelection } from '@codemirror/view';
  import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
  import { markdown, markdownLanguage, markdownKeymap } from '@codemirror/lang-markdown';
  import { syntaxHighlighting, HighlightStyle } from '@codemirror/language';
  import { autocompletion, type CompletionContext, type Completion } from '@codemirror/autocomplete';
  import { tags as t } from '@lezer/highlight';
  import { calloutBlocks } from '../callouts';
  import { app } from '../store.svelte';
  import { livePreview } from './livePreview';
  import { linkMenu, showMenu } from '../contextmenu.svelte';
  import { undo, redo } from '@codemirror/commands';


  // Right-click inside the page: link actions on a link, otherwise editing actions.
  function wrap(v: EditorView, before: string, after = before) {
    const { from, to } = v.state.selection.main;
    const text = v.state.sliceDoc(from, to);
    v.dispatch({ changes: { from, to, insert: before + text + after }, selection: { anchor: from + before.length, head: from + before.length + text.length } });
    v.focus();
  }
  function prefixLines(v: EditorView, prefix: string) {
    const { from, to } = v.state.selection.main;
    const a = v.state.doc.lineAt(from), b = v.state.doc.lineAt(to);
    const changes = [];
    for (let n = a.number; n <= b.number; n++) changes.push({ from: v.state.doc.line(n).from, insert: prefix });
    v.dispatch({ changes });
    v.focus();
  }
  function editorMenu(e: MouseEvent, v: EditorView) {
    const link = (e.target as HTMLElement).closest('.cm-wikilink') as HTMLElement | null;
    if (link?.dataset.title) {
      showMenu(e, linkMenu(link.dataset.title));
      return true;
    }
    const sel = v.state.selection.main;
    if (sel.empty) {
      const pos = v.posAtCoords({ x: e.clientX, y: e.clientY });
      if (pos != null) v.dispatch({ selection: { anchor: pos } });
    }
    const has = !v.state.selection.main.empty;
    const selected = () => v.state.sliceDoc(v.state.selection.main.from, v.state.selection.main.to);
    showMenu(e, [
      { label: 'Cut', icon: 'scissors', hint: 'Ctrl X', disabled: !has, run: async () => { await navigator.clipboard.writeText(selected()); v.dispatch(v.state.replaceSelection('')); v.focus(); } },
      { label: 'Copy', icon: 'copy', hint: 'Ctrl C', disabled: !has, run: async () => { await navigator.clipboard.writeText(selected()); v.focus(); } },
      {
        label: 'Paste', icon: 'clipboard-paste', hint: 'Ctrl V',
        run: async () => {
          try {
            const text = await navigator.clipboard.readText();
            v.dispatch(v.state.replaceSelection(text));
          } catch {
            app.notify('Press Ctrl V to paste here.');
          }
          v.focus();
        },
      },
      { sep: true },
      { label: 'Link to a page', icon: 'link', hint: '[[ ]]', run: () => wrap(v, '[[', ']]') },
      { label: 'Bold', icon: 'bold', hint: 'Ctrl B', run: () => wrap(v, '**') },
      { label: 'Italic', icon: 'italic', hint: 'Ctrl I', run: () => wrap(v, '*') },
      { label: 'Heading', icon: 'heading-2', run: () => prefixLines(v, '## ') },
      { label: 'Make secret', icon: 'eye-closed', hint: 'DM only', run: () => { const l = v.state.doc.lineAt(v.state.selection.main.from); v.dispatch({ changes: { from: l.from, insert: '> [!secret] Secret\n' } }); prefixLines(v, '> '); } },
      { sep: true },
      { label: 'Undo', icon: 'rotate-ccw', hint: 'Ctrl Z', run: () => void undo(v) },
      { label: 'Redo', icon: 'arrow-right-left', hint: 'Ctrl Y', run: () => void redo(v) },
    ]);
    return true;
  }

  let {
    value = $bindable(''),
    oninput,
    placeholder = 'Start writing. Type [[ to link a page, or / for headings, secrets, checklists and more.',
    renderBlock,
    onopen,
  }: {
    value?: string;
    oninput?: () => void;
    placeholder?: string;
    renderBlock: (md: string) => string;
    onopen: (title: string, e: MouseEvent) => void;
  } = $props();

  let host: HTMLDivElement;
  let view: EditorView | undefined;

  const BLOCKS = [
    { label: 'Heading', detail: 'Section title', text: '## ' },
    { label: 'Subheading', detail: 'Smaller title', text: '### ' },
    { label: 'Bullet list', detail: 'Simple list', text: '- ' },
    { label: 'Checklist', detail: 'Secrets, clues, to-dos', text: '- [ ] ' },
    ...calloutBlocks,
    { label: 'Embed a page', detail: 'Show another page here', text: '![[' },
    { label: 'Table', detail: 'Two columns', text: '| | |\n| --- | --- |\n| | |\n' },
    { label: 'Divider', detail: 'Horizontal line', text: '---\n' },
  ];

  function complete(ctx: CompletionContext) {
    const link = ctx.matchBefore(/\[\[[^\]\n]*/);
    if (link) {
      const q = link.text.slice(2).toLowerCase();
      const from = link.from + 2;
      const closes = ctx.state.sliceDoc(ctx.pos, ctx.pos + 2) === ']]';
      const opts: Completion[] = app.pages
        .filter((p) => p.title.toLowerCase().includes(q))
        .slice(0, 30)
        .map((p) => ({
          label: p.title,
          detail: app.typeById.get(p.type_id)?.name ?? '',
          apply: (v, _c, f, to) => v.dispatch({ changes: { from: f, to: closes ? to + 2 : to, insert: p.title + ']]' }, selection: { anchor: f + p.title.length + 2 } }),
        }));
      return { from, options: opts, filter: false };
    }
    const slash = ctx.matchBefore(/^\/[\w ]*/);
    if (slash) {
      return {
        from: slash.from,
        options: BLOCKS.map((b) => ({
          label: b.label,
          detail: b.detail,
          apply: (v: EditorView, _c: Completion, f: number, to: number) => v.dispatch({ changes: { from: f, to, insert: b.text }, selection: { anchor: f + b.text.length } }),
        })),
        filter: true,
      };
    }
    return null;
  }

  const highlight = HighlightStyle.define([
    { tag: t.heading, fontWeight: '700' },
    { tag: t.strong, fontWeight: '700' },
    { tag: t.emphasis, fontStyle: 'italic' },
    { tag: t.strikethrough, textDecoration: 'line-through' },
    { tag: t.monospace, fontFamily: 'ui-monospace, Consolas, monospace' },
    { tag: [t.processingInstruction, t.meta], color: 'var(--ink-4)' },
    { tag: t.url, color: 'var(--ink-3)' },
    { tag: t.link, color: 'var(--link)' },
  ]);

  onMount(() => {
    view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          history(),
          drawSelection(),
          EditorView.lineWrapping,
          markdown({ base: markdownLanguage }),
          syntaxHighlighting(highlight),
          keymap.of([{ key: 'Mod-b', run: (v) => (wrap(v, '**'), true) }, { key: 'Mod-i', run: (v) => (wrap(v, '*'), true) }, ...markdownKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          autocompletion({ override: [complete], icons: false }),
          ph(placeholder),
          livePreview({
            exists: (title) => app.pageByTitle.has(title.toLowerCase()),
            asset: (src) => app.asset(src),
            renderBlock,
          }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) {
              value = u.state.doc.toString();
              oninput?.();
            }
          }),
          EditorView.domEventHandlers({
            contextmenu(e, v) {
              return editorMenu(e, v);
            },
            mousedown(e, v) {
              if (e.button !== 0) return false;
              const el = (e.target as HTMLElement).closest('.cm-wikilink, a.wikilink') as HTMLElement | null;
              if (!el) return false;
              const title = el.dataset.title ?? '';
              // Like Obsidian: a click opens the link, unless the cursor is already in it (brackets showing).
              let editingHere = false;
              try {
                const at = v.posAtDOM(el);
                const sel = v.state.selection.main;
                const ln = v.state.doc.lineAt(at);
                editingHere = v.hasFocus && sel.head >= ln.from && sel.head <= ln.to && !!(e.target as HTMLElement).closest('.cm-line')?.textContent?.includes('[[');
              } catch {
                editingHere = false;
              }
              if (e.ctrlKey || e.metaKey || !editingHere) {
                e.preventDefault();
                onopen(title, e);
                return true;
              }
              return false;
            },
          }),
        ],
      }),
    });
    return () => view?.destroy();
  });

  // The body changed from outside (a template applied, a mention linked).
  $effect(() => {
    const v = value;
    if (view && v !== view.state.doc.toString()) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: v } });
  });

  export function focus() {
    view?.focus();
  }
</script>

<div class="live" bind:this={host}></div>

<style>
  .live {
    min-height: 320px;
    padding-bottom: 120px;
    cursor: text;
  }
  .live :global(.cm-editor) {
    outline: none;
    font-family: var(--font-ui);
    font-size: 16px;
    color: var(--ink);
    background: transparent;
  }
  .live :global(.cm-scroller) {
    font-family: inherit;
    line-height: 1.65;
    overflow: visible;
  }
  .live :global(.cm-content) {
    padding: 0;
    max-width: 70ch;
    caret-color: var(--accent);
  }
  .live :global(.cm-line) {
    padding: 0;
  }
  .live :global(.cm-cursor) {
    border-left: 2px solid var(--accent);
  }
  .live :global(.cm-selectionBackground),
  .live :global(.cm-focused .cm-selectionBackground) {
    background: color-mix(in srgb, var(--accent) 28%, transparent) !important;
  }
  .live :global(.cm-placeholder) {
    color: var(--ink-4);
    font-style: italic;
  }
  /* Headings read like a wiki article: serif section titles over a hairline, sans sub-sections. */
  .live :global(.cm-h) {
    font-family: var(--font-display);
    font-weight: 500;
    line-height: 1.3;
  }
  .live :global(.cm-h1) {
    font-size: 30px;
    color: var(--h1);
    padding-top: 0.6em;
  }
  .live :global(.cm-h2) {
    font-size: 26px;
    color: var(--h2);
    padding-top: 1em;
    padding-bottom: 3px;
    border-bottom: 1px solid var(--line-strong);
    margin-bottom: 8px;
  }
  .live :global(.cm-h3) {
    font-family: var(--font-ui);
    font-weight: 650;
    font-size: 17px;
    color: var(--h3);
    padding-top: 0.8em;
  }
  .live :global(.cm-h4) {
    font-family: var(--font-ui);
    font-weight: 650;
    font-size: 15.5px;
    color: var(--h4);
    padding-top: 0.5em;
  }
  .live :global(.cm-h5) {
    color: var(--h5);
  }
  .live :global(.cm-h6) {
    color: var(--h6);
  }
  .live :global(.cm-strong) {
    font-weight: 650;
    color: var(--ink);
  }
  .live :global(.cm-em) {
    font-style: italic;
  }
  .live :global(.cm-strike) {
    text-decoration: line-through;
    color: var(--ink-3);
  }
  .live :global(.cm-code) {
    font-family: ui-monospace, Consolas, monospace;
    font-size: 0.88em;
    color: var(--code);
    background: var(--bg-input);
    padding: 1px 4px;
  }
  .live :global(.cm-fence) {
    font-family: ui-monospace, Consolas, monospace;
    font-size: 14px;
    background: var(--bg-embed);
    padding: 0 12px;
  }
  .live :global(.cm-wikilink) {
    color: var(--link);
    cursor: pointer;
    text-decoration: underline;
    text-decoration-color: color-mix(in srgb, var(--link) 40%, transparent);
    text-underline-offset: 3px;
  }
  .live :global(.cm-unresolved) {
    color: var(--ink-3);
    text-decoration-style: dashed;
  }
  .live :global(.cm-bullet) {
    color: var(--ink-4);
    display: inline-block;
    width: 1em;
  }
  .live :global(.cm-check) {
    accent-color: var(--accent);
    margin: 0 6px 0 0;
    vertical-align: -2px;
    cursor: pointer;
  }
  .live :global(.cm-done) {
    color: var(--ink-3);
  }
  .live :global(.cm-rule) {
    display: inline-block;
    width: 100%;
    height: 1px;
    background: var(--line-strong);
    vertical-align: middle;
  }
  .live :global(.cm-quote) {
    border-left: 2px solid var(--h3);
    padding-left: 14px !important;
    color: var(--ink-2);
    font-style: italic;
  }
  .live :global(.cm-callout) {
    background: var(--bg-raised);
    border-left: 3px solid var(--ink-4);
    padding: 0 14px !important;
  }
  .live :global(.cm-callout-head) {
    padding-top: 8px !important;
    font-weight: 700;
    font-size: 14px;
    color: var(--ink-2);
  }
  .live :global(.cm-callout-head + .cm-line:not(.cm-callout)),
  .live :global(.cm-callout:not(.cm-callout-head):has(+ .cm-line:not(.cm-callout))) {
    padding-bottom: 8px !important;
  }
  .live :global(.cm-callout-secret) {
    border-left-color: #b48ad6;
    background: color-mix(in srgb, #b48ad6 9%, var(--bg-note));
  }
  .live :global(.cm-callout-head.cm-callout-secret) {
    color: var(--secret-ink, #d3b5ec);
  }
  .live :global(.cm-callout-read-aloud:not(.cm-callout-head)) {
    font-family: var(--font-display);
    font-style: italic;
  }
  .live :global(.cm-callout-location),
  .live :global(.cm-callout-place-summary),
  .live :global(.cm-callout-harvest) { border-left-color: var(--accent); }
  .live :global(.cm-callout-read-aloud),
  .live :global(.cm-callout-rumour),
  .live :global(.cm-callout-check),
  .live :global(.cm-callout-treasure),
  .live :global(.cm-callout-clue),
  .live :global(.cm-callout-quote) {
    border-left-color: var(--h3);
  }
  .live :global(.cm-callout-warning),
  .live :global(.cm-callout-hazard),
  .live :global(.cm-callout-encounter),
  .live :global(.cm-callout-danger) {
    border-left-color: var(--danger);
  }
  .live :global(.cm-callout-note),
  .live :global(.cm-callout-info) {
    border-left-color: var(--h5);
  }
  .live :global(.cm-prompt) {
    color: var(--ink-4);
    font-style: italic;
    font-family: var(--font-display);
  }
  .live :global(.cm-comment) {
    color: var(--ink-4);
  }
  .live :global(.cm-img) {
    max-width: 100%;
    display: block;
    margin: 6px 0;
  }
  .live :global(.cm-block) {
    margin: 4px 0;
    max-width: 100%;
  }
  .live :global(.cm-tooltip-autocomplete) {
    background: var(--bg-raised);
    border: 1px solid var(--line-strong);
    font-family: var(--font-ui);
  }
  .live :global(.cm-tooltip.cm-tooltip-autocomplete > ul) {
    font-family: var(--font-ui);
    font-size: 13.5px;
  }
  .live :global(.cm-tooltip-autocomplete ul li) {
    padding: 4px 10px !important;
  }
  .live :global(.cm-tooltip-autocomplete ul li[aria-selected]) {
    background: color-mix(in srgb, var(--accent) 22%, transparent);
    color: var(--ink);
  }
  .live :global(.cm-completionDetail) {
    color: var(--ink-3);
    font-style: normal;
    margin-left: 10px;
  }
</style>

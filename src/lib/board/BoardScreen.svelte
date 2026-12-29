<script lang="ts">
  // An infinite board (Obsidian Canvas compatible): the battlemap's
  // scenery and dots, page cards, notes, images, groups and arrows. It moves like
  // the battlemap: scroll or pinch to zoom, drag to pan. Double-click to write.
  import { onMount, untrack } from 'svelte';
  import { app } from '../store.svelte';
  import { beforeClosing } from '../unsaved';
  import { api } from '../api';
  import { render } from '../markdown';
  import { fileToDataUrl, pickImage } from '../image';
  import type { Board, CanvasEdge, CanvasNode } from '../types';
  import Icon from '../components/Icon.svelte';
  import Scenery from '../components/Scenery.svelte';
  import {readTable} from '../../modules/vtt/tablePrefs';
  import { linkMenu, showMenu, type MenuItem } from '../contextmenu.svelte';
  import LinkInput from '../components/LinkInput.svelte';
  import { linkTitle, relinkCards } from '../links';
  import { PRESETS, bounds, colorOf, curve, anchor, edgeGeometry, facing, hit, inside, isImage, nid, type Pt, type Side } from './geometry';

  let { id }: { id: string } = $props();

  let board = $state<Board | null>(null);
  let nodes = $state<CanvasNode[]>([]);
  let edges = $state<CanvasEdge[]>([]);
  let view = $state({ x: 0, y: 0, zoom: 1 });
  let selected = $state<Set<string>>(new Set());
  let selEdge = $state<string | null>(null);
  let editing = $state<string | null>(null);
  let root = $state<HTMLDivElement>();
  let size = $state({ w: 1200, h: 800 });
  let spaceDown = $state(false);
  let addingPage = $state(false);
  let pageDraft = $state('');
  /** Where the next page card goes, when it was asked for with a right-click. */
  let pageAt: Pt | undefined;

  const byId = $derived(new Map(nodes.map((n) => [n.id, n])));
  // Groups sit underneath everything else.
  const ordered = $derived([...nodes].sort((a, b) => (a.type === 'group' ? 0 : 1) - (b.type === 'group' ? 0 : 1)));

  onMount(async () => {
    const b = await api.getBoard(id);
    if (!b) return;
    board = b;
    nodes = b.data?.nodes ?? [];
    edges = b.data?.edges ?? [];
    if (b.data?.view) view = b.data.view;
    else requestAnimationFrame(fit);
  });

  // A note renamed in a window of its own while this board is open.
  let heard = app.renamed;
  $effect(() => {
    const now = app.renamed;
    if (!now || now === heard) return;
    heard = now;
    untrack(() => (nodes = relinkCards(nodes, now.from, now.to)));
  });

  // ----- saving and undo -----
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 500);
  }
  async function flush() {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    if (!board) return;
    await api.saveBoard({ id: board.id, name: board.name, data: { nodes: $state.snapshot(nodes), edges: $state.snapshot(edges), view: $state.snapshot(view) } });
  }
  $effect(() => () => untrack(flush));
  $effect(() => beforeClosing(() => { if (saveTimer) return flush(); }));

  let undoStack: string[] = [];
  let redoStack: string[] = [];
  const snap = () => JSON.stringify({ nodes: $state.snapshot(nodes), edges: $state.snapshot(edges) });
  function checkpoint() {
    undoStack.push(snap());
    if (undoStack.length > 80) undoStack.shift();
    redoStack = [];
  }
  function restore(s: string) {
    const d = JSON.parse(s);
    nodes = d.nodes;
    edges = d.edges;
    selected = new Set();
    selEdge = null;
    save();
  }
  function undo() {
    const s = undoStack.pop();
    if (!s) return;
    redoStack.push(snap());
    restore(s);
  }
  function redo() {
    const s = redoStack.pop();
    if (!s) return;
    undoStack.push(snap());
    restore(s);
  }

  // ----- view -----
  const toWorld = (cx: number, cy: number): Pt => {
    const r = root!.getBoundingClientRect();
    return { x: (cx - r.left - view.x) / view.zoom, y: (cy - r.top - view.y) / view.zoom };
  };
  const centerWorld = () => ({ x: (size.w / 2 - view.x) / view.zoom, y: (size.h / 2 - view.y) / view.zoom });

  function zoomAt(cx: number, cy: number, factor: number) {
    const r = root!.getBoundingClientRect();
    const z = Math.min(3, Math.max(0.08, view.zoom * factor));
    const px = cx - r.left;
    const py = cy - r.top;
    view = { zoom: z, x: px - ((px - view.x) / view.zoom) * z, y: py - ((py - view.y) / view.zoom) * z };
    save();
  }

  function fit() {
    const b = bounds(nodes);
    if (!b) {
      view = { x: size.w / 2, y: size.h / 2, zoom: 1 };
      return;
    }
    const pad = 80;
    const z = Math.min(1.2, Math.max(0.08, Math.min((size.w - pad * 2) / b.width, (size.h - pad * 2) / b.height)));
    view = { zoom: z, x: size.w / 2 - (b.x + b.width / 2) * z, y: size.h / 2 - (b.y + b.height / 2) * z };
    save();
  }

  function onWheel(e: WheelEvent) {
    // A chosen note with more to read scrolls. Anywhere else the wheel zooms.
    const text = (e.target as HTMLElement).closest<HTMLElement>('.node.sel .scrollable, .text-edit');
    if (text && text.scrollHeight > text.clientHeight + 1 && !e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    if (e.deltaY) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey || e.metaKey ? 0.01 : 0.0015) * (e.deltaMode ? 30 : 1) * readTable(app.settings.vttV1).zoomSpeed / 100));
  }

  // ----- dragging -----
  type Drag =
    | { kind: 'pan'; sx: number; sy: number; ox: number; oy: number; moved: boolean }
    | { kind: 'move'; start: Pt; orig: Map<string, Pt>; moved: boolean }
    | { kind: 'resize'; nodeId: string; start: Pt; w: number; h: number }
    | { kind: 'connect'; from: string; side: Side; to: Pt }
    | { kind: 'box'; start: Pt; to: Pt };
  let drag = $state<Drag | null>(null);
  const GRID = 20;
  const snapTo = (v: number, alt: boolean) => (alt === app.prefs.boardSnap ? v : Math.round(v / GRID) * GRID);

  function bgDown(e: PointerEvent) {
    if (e.button !== 0 && e.button !== 1) return;
    if ((e.target as HTMLElement).closest('.ui')) return;
    editing = null;
    selEdge = null;
    if (e.shiftKey && e.button === 0 && !spaceDown) {
      const p = toWorld(e.clientX, e.clientY);
      drag = { kind: 'box', start: p, to: p };
    } else {
      drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y, moved: false };
    }
    listen();
  }

  function nodeDown(e: PointerEvent, n: CanvasNode) {
    if (e.button === 1 || spaceDown) return; // let the board pan
    if (e.button !== 0) return;
    if (editing === n.id) return;
    e.stopPropagation();
    selEdge = null;
    if (e.shiftKey) {
      const next = new Set(selected);
      if (next.has(n.id)) next.delete(n.id);
      else next.add(n.id);
      selected = next;
    } else if (!selected.has(n.id)) selected = new Set([n.id]);
    // Moving a group carries what's inside it.
    const ids = new Set(selected);
    for (const g of nodes.filter((x) => x.type === 'group' && ids.has(x.id))) for (const m of nodes) if (inside(m, g)) ids.add(m.id);
    const orig = new Map<string, Pt>();
    for (const m of nodes) if (ids.has(m.id)) orig.set(m.id, { x: m.x, y: m.y });
    drag = { kind: 'move', start: toWorld(e.clientX, e.clientY), orig, moved: false };
    listen();
  }

  function resizeDown(e: PointerEvent, n: CanvasNode) {
    e.stopPropagation();
    checkpoint();
    drag = { kind: 'resize', nodeId: n.id, start: toWorld(e.clientX, e.clientY), w: n.width, h: n.height };
    listen();
  }

  function connectDown(e: PointerEvent, n: CanvasNode, side: Side) {
    e.stopPropagation();
    drag = { kind: 'connect', from: n.id, side, to: toWorld(e.clientX, e.clientY) };
    listen();
  }

  function listen() {
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  }

  function onMove(e: PointerEvent) {
    const d = drag;
    if (!d) return;
    if (d.kind === 'pan') {
      view = { ...view, x: d.ox + e.clientX - d.sx, y: d.oy + e.clientY - d.sy };
      if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 3) d.moved = true;
    } else if (d.kind === 'move') {
      const p = toWorld(e.clientX, e.clientY);
      const dx = p.x - d.start.x;
      const dy = p.y - d.start.y;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) < 2 / view.zoom) return;
      if (!d.moved) checkpoint();
      d.moved = true;
      nodes = nodes.map((n) => {
        const o = d.orig.get(n.id);
        return o ? { ...n, x: snapTo(o.x + dx, e.altKey), y: snapTo(o.y + dy, e.altKey) } : n;
      });
    } else if (d.kind === 'resize') {
      const p = toWorld(e.clientX, e.clientY);
      nodes = nodes.map((n) =>
        n.id === d.nodeId ? { ...n, width: Math.max(80, snapTo(d.w + p.x - d.start.x, e.altKey)), height: Math.max(40, snapTo(d.h + p.y - d.start.y, e.altKey)) } : n,
      );
    } else if (d.kind === 'connect' || d.kind === 'box') {
      drag = { ...d, to: toWorld(e.clientX, e.clientY) };
    }
  }

  function onUp(e: PointerEvent) {
    window.removeEventListener('pointermove', onMove);
    const d = drag;
    drag = null;
    if (!d) return;
    if (d.kind === 'pan') {
      if (!d.moved) selected = new Set();
      save();
    } else if (d.kind === 'move' || d.kind === 'resize') {
      save();
    } else if (d.kind === 'box') {
      const x1 = Math.min(d.start.x, d.to.x), y1 = Math.min(d.start.y, d.to.y);
      const x2 = Math.max(d.start.x, d.to.x), y2 = Math.max(d.start.y, d.to.y);
      selected = new Set(nodes.filter((n) => n.x >= x1 && n.y >= y1 && n.x + n.width <= x2 && n.y + n.height <= y2).map((n) => n.id));
    } else if (d.kind === 'connect') {
      const p = toWorld(e.clientX, e.clientY);
      const target = [...ordered].reverse().find((n) => n.id !== d.from && hit(n, p));
      if (target) {
        checkpoint();
        edges = [...edges, { id: nid(), fromNode: d.from, fromSide: d.side, toNode: target.id, toEnd: 'arrow' }];
        save();
      }
    }
  }

  // ----- creating -----
  function add(n: Omit<CanvasNode, 'id'>, edit = false) {
    checkpoint();
    const node = { id: nid(), ...n };
    nodes = [...nodes, node];
    selected = new Set([node.id]);
    if (edit) editing = node.id;
    save();
    return node;
  }
  const at = (p: Pt, w: number, h: number) => ({ x: snapTo(p.x - w / 2, false), y: snapTo(p.y - h / 2, false), width: w, height: h });

  function bgDouble(e: MouseEvent) {
    if ((e.target as HTMLElement).closest('.node, .ui')) return;
    add({ type: 'text', text: '', ...at(toWorld(e.clientX, e.clientY), 260, 120) }, true);
  }
  const addNote = (p = centerWorld()) => add({ type: 'text', text: '', ...at(p, 260, 120) }, true);
  const addGroup = (p = centerWorld()) => add({ type: 'group', label: 'Group', ...at(p, 640, 420) });
  async function addImage(p = centerWorld()) {
    const url = await pickImage(1600);
    if (url) add({ type: 'file', file: url, ...at(p, 360, 260) });
  }
  function addPageByTitle(title: string, p: Pt = centerWorld()) {
    const t = linkTitle(title).trim();
    if (!t) return;
    const pg = app.pageByTitle.get(t.toLowerCase());
    add({ type: 'file', file: pg?.title ?? t, ...at(p, 300, pg?.banner ? 260 : 150) });
  }
  function pageChosen() {
    addPageByTitle(pageDraft, pageAt);
    pageAt = undefined;
    pageDraft = '';
    addingPage = false;
  }

  // Drop pages from the sidebar, or image files from the computer.
  function onDrop(e: DragEvent) {
    e.preventDefault();
    const p = toWorld(e.clientX, e.clientY);
    const title = e.dataTransfer?.getData('text/lair-page');
    if (title) return addPageByTitle(title, p);
    const files = [...(e.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith('image/'));
    files.forEach(async (f, i) => {
      const url = await fileToDataUrl(f, 1600);
      add({ type: 'file', file: url, ...at({ x: p.x + i * 40, y: p.y + i * 40 }, 360, 260) });
    });
  }

  // ----- editing -----
  function remove() {
    if (!selected.size && !selEdge) return;
    checkpoint();
    if (selEdge) edges = edges.filter((x) => x.id !== selEdge);
    nodes = nodes.filter((n) => !selected.has(n.id));
    edges = edges.filter((x) => !selected.has(x.fromNode) && !selected.has(x.toNode));
    selected = new Set();
    selEdge = null;
    save();
  }
  function duplicate() {
    if (!selected.size) return;
    checkpoint();
    const copies = nodes.filter((n) => selected.has(n.id)).map((n) => ({ ...n, id: nid(), x: n.x + 40, y: n.y + 40 }));
    nodes = [...nodes, ...copies];
    selected = new Set(copies.map((c) => c.id));
    save();
  }
  function setColor(c: string) {
    checkpoint();
    if (selEdge) edges = edges.map((x) => (x.id === selEdge ? { ...x, color: c } : x));
    nodes = nodes.map((n) => (selected.has(n.id) ? { ...n, color: c } : n));
    save();
  }
  function updateNode(nodeId: string, patch: Partial<CanvasNode>) {
    nodes = nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n));
    save();
  }
  function finishEdit(stale: CanvasNode) {
    editing = null;
    const n = nodes.find((x) => x.id === stale.id);
    if (n && n.type === 'text' && !n.text?.trim()) {
      nodes = nodes.filter((x) => x.id !== n.id);
      save();
    }
  }
  const selectedEdge = $derived(selEdge ? edges.find((x) => x.id === selEdge) : undefined);
  function updateEdge(patch: Partial<CanvasEdge>) {
    if (!selEdge) return;
    edges = edges.map((x) => (x.id === selEdge ? { ...x, ...patch } : x));
    save();
  }

  // ----- right-click -----
  const colours = (current?: string): MenuItem => ({
    colours: ['', ...Object.keys(PRESETS)].map((value, i) => ({ value, label: value ? 'Colour ' + i : 'No colour', colour: colorOf(value), on: (current ?? '') === value })),
    pick: setColor,
  });
  /** Move the chosen cards over or under the others. */
  function stack(top: boolean) {
    checkpoint();
    const mine = nodes.filter((n) => selected.has(n.id)), rest = nodes.filter((n) => !selected.has(n.id));
    nodes = top ? [...rest, ...mine] : [...mine, ...rest];
    save();
  }
  function groupChosen() {
    const b = bounds(nodes.filter((n) => selected.has(n.id)));
    if (b) add({ type: 'group', label: 'Group', x: b.x - 30, y: b.y - 50, width: b.width + 60, height: b.height + 80 }, true);
  }
  function boardMenu(e: MouseEvent) {
    const el = e.target as HTMLElement;
    if (el.closest('.ui, textarea, input')) return;
    const p = toWorld(e.clientX, e.clientY);
    selected = new Set();
    selEdge = null;
    showMenu(e, [
      { quick: [
        { label: 'Note', icon: 'sticky-note', run: () => void addNote(p) },
        { label: 'Page', icon: 'file-text', run: () => { pageAt = p; addingPage = true; } },
        { label: 'Image', icon: 'image-plus', run: () => addImage(p) },
        { label: 'Group', icon: 'square-dashed', run: () => void addGroup(p) },
      ] },
      { sep: true },
      { label: 'Undo', icon: 'undo-2', hint: 'Ctrl Z', disabled: !undoStack.length, run: undo },
      { label: 'Redo', icon: 'redo-2', hint: 'Ctrl Y', disabled: !redoStack.length, run: redo },
      { sep: true },
      { label: 'Select everything', icon: 'scan', hint: 'Ctrl A', disabled: !nodes.length, run: () => void (selected = new Set(nodes.map((n) => n.id))) },
      { label: 'Show the whole board', icon: 'maximize', hint: 'Shift 1', disabled: !nodes.length, run: fit },
    ]);
  }
  function cardMenu(e: MouseEvent, n: CanvasNode) {
    if (editing === n.id) return;
    const link = (e.target as HTMLElement).closest<HTMLElement>('a.wikilink');
    if (link?.dataset.title) return showMenu(e, linkMenu(link.dataset.title));
    selEdge = null;
    if (!selected.has(n.id)) selected = new Set([n.id]);
    const many = selected.size > 1, picture = n.type === 'file' && isImage(n.file);
    const pg = n.type === 'file' && !picture ? app.pageByTitle.get((n.file ?? '').toLowerCase()) : undefined;
    const writes = n.type === 'text' || n.type === 'group';
    showMenu(e, [
      many ? { head: selected.size + ' cards', icon: 'layers' }
        : { head: pg?.title ?? (n.type === 'file' && !picture ? n.file : n.type === 'group' ? n.label || 'Group' : picture ? 'Picture' : n.type === 'link' ? 'Link' : 'Note'), icon: pg ? app.typeById.get(pg.type_id)?.icon : picture ? 'image' : n.type === 'group' ? 'square-dashed' : 'sticky-note' },
      ...(many ? [{ label: 'Group these', icon: 'square-dashed', run: groupChosen }]
        : writes ? [{ label: n.type === 'group' ? 'Rename' : 'Edit', icon: 'pencil', hint: 'Enter', run: () => { checkpoint(); editing = n.id; } }]
        : pg ? [{ label: 'Open', icon: 'file-text', run: () => app.go({ name: 'page', id: pg.id }) }, { label: 'Open beside', icon: 'columns-2', run: () => app.openSplit(pg.id) }, { label: 'Rename', icon: 'pencil', run: () => app.renameNote(pg.id) }]
        : picture ? [] : [{ label: n.type === 'link' ? 'Open link' : 'Create this page', icon: n.type === 'link' ? 'globe' : 'plus', run: () => openNode(n, e) }]),
      colours(many ? undefined : n.color),
      { sep: true },
      { label: 'Duplicate', icon: 'copy', hint: 'Ctrl D', run: duplicate },
      { label: 'Bring to front', icon: 'arrow-up', run: () => stack(true) },
      { label: 'Send to back', icon: 'arrow-down', run: () => stack(false) },
      { sep: true },
      { label: many ? 'Delete these' : 'Delete', icon: 'trash-2', hint: 'Del', danger: true, run: remove },
    ]);
  }
  function arrowMenu(e: MouseEvent, ed: CanvasEdge) {
    selEdge = ed.id;
    selected = new Set();
    showMenu(e, [
      { head: ed.label || 'Arrow', icon: 'move-right' },
      { label: ed.label ? 'Change the label' : 'Add a label', icon: 'pencil', run: () => void setTimeout(() => root?.querySelector<HTMLInputElement>('.elabel-input')?.focus()) },
      { label: 'Arrow at both ends', icon: 'arrow-right-left', on: ed.fromEnd === 'arrow', run: () => { checkpoint(); updateEdge({ fromEnd: ed.fromEnd === 'arrow' ? 'none' : 'arrow' }); } },
      colours(ed.color),
      { sep: true },
      { label: 'Delete arrow', icon: 'trash-2', hint: 'Del', danger: true, run: remove },
    ]);
  }

  function onKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable]')) return;
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === ' ') {
      spaceDown = true;
      e.preventDefault();
    } else if (e.key === 'Delete' || e.key === 'Backspace') remove();
    else if (mod && e.key.toLowerCase() === 'z') (e.preventDefault(), e.shiftKey ? redo() : undo());
    else if (mod && e.key.toLowerCase() === 'y') (e.preventDefault(), redo());
    else if (mod && e.key.toLowerCase() === 'd') (e.preventDefault(), duplicate());
    else if (mod && e.key.toLowerCase() === 'a') (e.preventDefault(), (selected = new Set(nodes.map((n) => n.id))));
    else if (e.key === 'Escape') ((selected = new Set()), (selEdge = null));
    else if (e.key === 'Enter' && selected.size === 1) {
      const n = byId.get([...selected][0]);
      if (n && (n.type === 'text' || n.type === 'group')) (e.preventDefault(), checkpoint(), (editing = n.id));
    } else if (mod && (e.key === '=' || e.key === '+')) (e.preventDefault(), zoomAt(size.w / 2 + root!.getBoundingClientRect().left, size.h / 2 + root!.getBoundingClientRect().top, 1.2));
    else if (mod && e.key === '-') (e.preventDefault(), zoomAt(size.w / 2 + root!.getBoundingClientRect().left, size.h / 2 + root!.getBoundingClientRect().top, 1 / 1.2));
    else if (e.shiftKey && e.key === '!') fit();
  }

  function openNode(n: CanvasNode, e: MouseEvent) {
    if (n.type === 'file' && !isImage(n.file)) {
      const pg = app.pageByTitle.get((n.file ?? '').toLowerCase());
      if (pg) app.openPage(pg.id, e);
      else app.openTitle(n.file ?? '');
    } else if (n.type === 'text' || n.type === 'group') {
      checkpoint();
      editing = n.id;
    } else if (n.type === 'link' && n.url) window.open(n.url, '_blank');
  }

  function proseClick(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest('a.wikilink') as HTMLAnchorElement | null;
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    const pg = app.pageByTitle.get((a.dataset.title ?? '').toLowerCase());
    if (pg) app.openPage(pg.id, e);
    else app.openTitle(a.dataset.title ?? '');
  }

  const renderText = (md: string) => render(md, { resolve: (t) => app.pageByTitle.get(t.toLowerCase()), showSecrets: app.settings.showSecrets !== false, asset: (s) => app.asset(s) });

  async function rename(name: string) {
    if (!board || !name.trim()) return;
    board.name = name.trim();
    await flush();
  }

  const SIDES: Side[] = ['top', 'right', 'bottom', 'left'];
</script>

<svelte:window onkeydown={onKey} onkeyup={(e) => e.key === ' ' && (spaceDown = false)} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="board"
  class:panning={spaceDown || drag?.kind === 'pan'}
  bind:this={root}
  bind:clientWidth={size.w}
  bind:clientHeight={size.h}
  onpointerdown={bgDown}
  ondblclick={bgDouble}
  oncontextmenu={boardMenu}
  onwheel={onWheel}
  ondragover={(e) => e.preventDefault()}
  ondrop={onDrop}
>
  <Scenery x={view.x} y={view.y} />
  <div class="layer" style:transform={`translate(${view.x}px, ${view.y}px) scale(${view.zoom})`}>
    <svg class="edges" width="1" height="1">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
        </marker>
      </defs>
      {#each edges as ed (ed.id)}
        {@const a = byId.get(ed.fromNode)}
        {@const b = byId.get(ed.toNode)}
        {#if a && b}
          {@const g = edgeGeometry(ed, a, b)}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <g class="edge" class:sel={selEdge === ed.id} style:--ec={colorOf(ed.color) || 'var(--on-art)'}>
            <path class="hitline" d={g.path} onpointerdown={(e) => (e.stopPropagation(), (selEdge = ed.id), (selected = new Set()))} oncontextmenu={(e) => arrowMenu(e, ed)} />
            <path
              class="line"
              d={g.path}
              marker-end={(ed.toEnd ?? 'arrow') === 'arrow' ? 'url(#arrow)' : undefined}
              marker-start={ed.fromEnd === 'arrow' ? 'url(#arrow)' : undefined}
            />
            {#if ed.label}
              <foreignObject x={g.mid.x - 90} y={g.mid.y - 14} width="180" height="28">
                <div class="elabel"><span>{ed.label}</span></div>
              </foreignObject>
            {/if}
          </g>
        {/if}
      {/each}
      {#if drag?.kind === 'connect'}
        {@const a = byId.get(drag.from)}
        {#if a}
          <path class="line temp" d={curve(anchor(a, drag.side), drag.side, drag.to, null).path} marker-end="url(#arrow)" />
        {/if}
      {/if}
    </svg>

    {#each ordered as n (n.id)}
      {@const c = colorOf(n.color)}
      {@const pg = n.type === 'file' && !isImage(n.file) ? app.pageByTitle.get((n.file ?? '').toLowerCase()) : undefined}
      {@const t = pg ? app.typeById.get(pg.type_id) : undefined}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        class="node {n.type}"
        class:sel={selected.has(n.id)}
        class:img={n.type === 'file' && isImage(n.file)}
        class:editing={editing === n.id}
        style:left={`${n.x}px`}
        style:top={`${n.y}px`}
        style:width={`${n.width}px`}
        style:height={`${n.height}px`}
        style:--c={c || (t?.color ?? '')}
        onpointerdown={(e) => nodeDown(e, n)}
        oncontextmenu={(e) => cardMenu(e, n)}
        ondblclick={(e) => (e.stopPropagation(), openNode(n, e))}
      >
        {#if n.type === 'group'}
          {#if editing === n.id}
            <!-- svelte-ignore a11y_autofocus -->
            <input class="glabel-input" autofocus value={n.label ?? ''} oninput={(e) => updateNode(n.id, { label: e.currentTarget.value })} onblur={() => finishEdit(n)} onkeydown={(e) => e.key === 'Enter' && finishEdit(n)} />
          {:else}
            <div class="glabel">{n.label || 'Group'}</div>
          {/if}
        {:else if n.type === 'text'}
          {#if editing === n.id}
            <!-- svelte-ignore a11y_autofocus -->
            <textarea
              class="text-edit"
              autofocus
              value={n.text ?? ''}
              placeholder="Write… use [[ ]] to link pages"
              oninput={(e) => updateNode(n.id, { text: e.currentTarget.value })}
              onblur={() => finishEdit(n)}
              onkeydown={(e) => e.key === 'Escape' && (e.currentTarget as HTMLTextAreaElement).blur()}
            ></textarea>
          {:else}
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <div class="prose scrollable" onclick={proseClick}>{@html renderText(n.text ?? '')}</div>
          {/if}
        {:else if n.type === 'file' && isImage(n.file)}
          <img src={app.asset(n.file)} alt="" draggable="false" />
        {:else if n.type === 'file'}
          <div class="card" class:missing={!pg}>
            {#if pg?.banner}<div class="card-banner" style:background-image={`url("${app.asset(pg.banner)}")`}></div>{/if}
            <div class="card-body">
              <div class="card-type"><Icon name={t?.icon ?? 'file-text'} size={12} /> {pg ? pg.subtype || t?.name : 'Not written yet'}</div>
              <div class="card-title">{pg?.title ?? n.file}</div>
              {#if pg?.summary}<div class="card-sum">{pg.summary}</div>{/if}
            </div>
          </div>
        {:else if n.type === 'link'}
          <div class="card"><div class="card-body"><div class="card-type"><Icon name="globe" size={12} /> Link</div><div class="card-sum">{n.url}</div></div></div>
        {/if}

        {#if selected.size === 1 && selected.has(n.id) && editing !== n.id}
          {#each SIDES as s}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="port {s}" title="Drag to connect" onpointerdown={(e) => connectDown(e, n, s)}></div>
          {/each}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="resize" title="Resize" onpointerdown={(e) => resizeDown(e, n)}></div>
        {/if}
      </div>
    {/each}
  </div>

  {#if drag?.kind === 'box'}
    {@const x1 = Math.min(drag.start.x, drag.to.x) * view.zoom + view.x}
    {@const y1 = Math.min(drag.start.y, drag.to.y) * view.zoom + view.y}
    <div class="boxsel" style:left={`${x1}px`} style:top={`${y1}px`} style:width={`${Math.abs(drag.to.x - drag.start.x) * view.zoom}px`} style:height={`${Math.abs(drag.to.y - drag.start.y) * view.zoom}px`}></div>
  {/if}

  <!-- header -->
  <div class="ui top glass">
    <button class="btn icon ghost" title="All boards" onclick={() => app.go({ name: 'boards' })}><Icon name="arrow-left" size={16} /></button>
    {#if board}
      <input class="name display" value={board.name} onchange={(e) => rename(e.currentTarget.value)} />
    {/if}
  </div>

  <!-- selection tools -->
  {#if selected.size || selEdge}
    <div class="ui seltools glass">
      {#each ['', ...Object.keys(PRESETS)] as c}
        <button class="swatch" class:none={!c} style:--s={colorOf(c)} title={c ? 'Colour' : 'No colour'} onclick={() => setColor(c)}></button>
      {/each}
      {#if selectedEdge}
        <span class="sep"></span>
        <input class="input elabel-input" placeholder="Label" value={selectedEdge.label ?? ''} oninput={(e) => updateEdge({ label: e.currentTarget.value })} />
        <button
          class="btn icon small ghost"
          title="Arrow at both ends"
          onclick={() => updateEdge({ fromEnd: selectedEdge.fromEnd === 'arrow' ? 'none' : 'arrow' })}><Icon name="arrow-right-left" size={14} /></button>
      {:else}
        <span class="sep"></span>
        <button class="btn icon small ghost" title="Duplicate (Ctrl D)" onclick={duplicate}><Icon name="layers" size={14} /></button>
      {/if}
      <button class="btn icon small ghost" title="Delete" onclick={remove}><Icon name="trash-2" size={14} /></button>
    </div>
  {/if}

  <!-- bottom toolbar -->
  <div class="ui dock glass">
    <button title="Note (or double-click the board)" onclick={() => addNote()}><Icon name="sticky-note" size={17} /><span>Note</span></button>
    <button title="Add a page card" onclick={() => ((pageAt = undefined), (addingPage = !addingPage))}><Icon name="file-text" size={17} /><span>Page</span></button>
    <button title="Image" onclick={() => addImage()}><Icon name="image-plus" size={17} /><span>Image</span></button>
    <button title="Group" onclick={() => addGroup()}><Icon name="square-dashed" size={17} /><span>Group</span></button>
    <span class="sep"></span>
    <button title="Undo (Ctrl Z)" onclick={undo}><Icon name="undo-2" size={17} /></button>
    <button title="Redo (Ctrl Shift Z)" onclick={redo}><Icon name="redo-2" size={17} /></button>
    <span class="sep"></span>
    <button title="Zoom out" onclick={() => zoomAt(root!.getBoundingClientRect().left + size.w / 2, root!.getBoundingClientRect().top + size.h / 2, 1 / 1.25)}><Icon name="minus" size={17} /></button>
    <button class="pct" title="Fit everything (Shift 1)" onclick={fit}>{Math.round(view.zoom * 100)}%</button>
    <button title="Zoom in" onclick={() => zoomAt(root!.getBoundingClientRect().left + size.w / 2, root!.getBoundingClientRect().top + size.h / 2, 1.25)}><Icon name="plus" size={17} /></button>
    {#if addingPage}
      <div class="page-pop glass">
        <LinkInput bind:value={pageDraft} onchange={pageChosen} placeholder="Find a page (or drag one from the sidebar)" />
      </div>
    {/if}
  </div>

  {#if board && !nodes.length}
    <div class="ui hint glass">
      <p class="display">An empty board</p>
      <p class="muted">Double-click to write a note, drag pages in from the sidebar, or use the tools below.<br />Scroll to zoom, drag to move around. Drag from a card's edge dot to draw an arrow.</p>
    </div>
  {/if}
</div>

<style>
  .board {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background-color: var(--bg-app);
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  .board.panning {
    cursor: grabbing;
  }
  .layer {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }
  .edges {
    position: absolute;
    left: 0;
    top: 0;
    overflow: visible;
    pointer-events: none;
  }
  .edge .line {
    filter: drop-shadow(0 0 1.5px #000b);
    fill: none;
    stroke: var(--ec);
    stroke-width: 2.2;
  }
  .edge.sel .line {
    stroke-width: 3.4;
    filter: drop-shadow(0 0 4px var(--ec));
  }
  .hitline {
    fill: none;
    stroke: transparent;
    stroke-width: 16;
    pointer-events: stroke;
    cursor: pointer;
  }
  .line.temp {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2.2;
    stroke-dasharray: 6 5;
  }
  .elabel {
    display: flex;
    justify-content: center;
  }
  .elabel span {
    background: var(--bg-raised);
    border: 1px solid var(--line-strong);
    color: var(--ink-2);
    font-size: 12px;
    padding: 2px 8px;
    border-radius: 6px;
    white-space: nowrap;
  }

  .node {
    position: absolute;
    border-radius: 6px;
    background: var(--bg-raised);
    border: 1.5px solid color-mix(in srgb, var(--c, var(--ink)) 30%, transparent);
    box-shadow: 0 10px 30px -14px rgba(0, 0, 0, 0.9);
    cursor: grab;
  }
  .node:not(.group):hover {
    border-color: color-mix(in srgb, var(--c, var(--ink)) 55%, transparent);
  }
  .node.text {
    background: color-mix(in srgb, var(--c, var(--bg-raised)) 14%, var(--bg-raised));
    border-color: color-mix(in srgb, var(--c, var(--ink)) 45%, transparent);
  }
  .node.sel {
    border-color: var(--accent) !important;
    box-shadow: 0 0 0 1px var(--accent), 0 10px 30px -14px rgba(0, 0, 0, 0.9);
  }
  .node.group {
    background: color-mix(in srgb, var(--c, #000) 16%, transparent);
    border: 1.5px dashed color-mix(in srgb, var(--c, var(--on-art)) 60%, var(--on-art));
    box-shadow: none;
    border-radius: 6px;
  }
  .glabel,
  .glabel-input {
    position: absolute;
    bottom: 100%;
    left: 6px;
    margin-bottom: 6px;
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 600;
    color: var(--on-art);
    text-shadow: 0 0 5px #000c;
    white-space: nowrap;
  }
  .glabel-input {
    color: var(--ink);
    text-shadow: none;
    background: var(--bg-app);
    border: 1px solid var(--accent);
    border-radius: 6px;
    padding: 0 6px;
    outline: none;
    width: 300px;
  }
  .prose {
    height: 100%;
    overflow: auto;
    padding: 12px 16px;
    font-size: 14px;
    line-height: 1.55;
    user-select: text;
    cursor: inherit;
  }
  .prose :global(h1),
  .prose :global(h2),
  .prose :global(h3) {
    margin: 0.2em 0 0.3em;
    border: 0;
  }
  .prose :global(p) {
    margin: 0 0 0.6em;
  }
  .text-edit {
    width: 100%;
    height: 100%;
    background: transparent;
    border: 0;
    outline: 0;
    resize: none;
    color: var(--ink);
    font: inherit;
    font-size: 14px;
    line-height: 1.55;
    padding: 12px 16px;
    user-select: text;
  }
  .node.img {
    overflow: hidden;
    background: #000;
  }
  .node.img img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    pointer-events: none;
  }
  .card {
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-radius: 6px;
  }
  .card-banner {
    flex: 1 1 55%;
    min-height: 40px;
    background-size: cover;
    background-position: center;
  }
  .card-body {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 3px;
    border-top: 3px solid var(--c, transparent);
  }
  .card-type {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 13px;
    font-style: italic;
    color: var(--ink-2);
  }
  .card-title {
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 600;
    line-height: 1.15;
  }
  .card-sum {
    font-size: 12.5px;
    color: var(--ink-2);
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
  }
  .card.missing .card-title {
    color: var(--ink-3);
    font-style: italic;
  }
  .port {
    position: absolute;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--bg-app);
    border: 2px solid var(--accent);
    cursor: crosshair;
    z-index: 3;
  }
  .port:hover {
    background: var(--accent);
  }
  .port.top {
    top: -8px;
    left: calc(50% - 7px);
  }
  .port.bottom {
    bottom: -8px;
    left: calc(50% - 7px);
  }
  .port.left {
    left: -8px;
    top: calc(50% - 7px);
  }
  .port.right {
    right: -8px;
    top: calc(50% - 7px);
  }
  .resize {
    position: absolute;
    right: -5px;
    bottom: -5px;
    width: 14px;
    height: 14px;
    cursor: nwse-resize;
    border-right: 2.5px solid var(--accent);
    border-bottom: 2.5px solid var(--accent);
    border-radius: 0 0 6px 0;
    z-index: 3;
  }
  .boxsel {
    position: absolute;
    border: 1px solid var(--accent);
    background: color-mix(in srgb, var(--accent) 10%, transparent);
    pointer-events: none;
  }

  .ui {
    position: absolute;
    z-index: 10;
  }
  .top {
    top: 14px;
    left: 14px;
    padding: 4px 6px;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .name {
    background: transparent;
    border: 1px solid transparent;
    border-radius: 8px;
    color: var(--ink);
    font-size: 26px;
    font-weight: 600;
    padding: 0 8px;
    outline: none;
    width: 300px;
    text-overflow: ellipsis;
  }
  .name:hover,
  .name:focus {
    border-color: var(--line-strong);
    background: var(--bg-input);
  }
  .dock {
    left: 50%;
    bottom: 18px;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 6px;
    border-radius: 6px;
    box-shadow: var(--shadow);
  }
  .dock button {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 36px;
    padding: 0 11px;
    border-radius: 9px;
    color: var(--ink-2);
    font-size: 12.5px;
  }
  .dock button:hover {
    background: color-mix(in srgb, var(--ink) 7%, transparent);
    color: var(--ink);
  }
  .dock .pct {
    min-width: 54px;
    justify-content: center;
    font-variant-numeric: tabular-nums;
  }
  .sep {
    width: 1px;
    height: 22px;
    background: var(--line-strong);
    margin: 0 5px;
  }
  .page-pop {
    position: absolute;
    bottom: calc(100% + 10px);
    left: 40px;
    width: 340px;
    padding: 8px;
    border-radius: 6px;
  }
  .page-pop :global(.menu) {
    top: auto !important;
    bottom: calc(100% + 4px);
  }
  .seltools {
    top: 14px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 6px 8px;
    border-radius: 6px;
  }
  .swatch {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--s);
    border: 2px solid color-mix(in srgb, var(--ink) 15%, transparent);
  }
  .swatch.none {
    background: linear-gradient(135deg, transparent 45%, var(--danger) 45%, var(--danger) 55%, transparent 55%), #222;
  }
  .swatch:hover {
    border-color: white;
  }
  .elabel-input {
    height: 28px;
    width: 160px;
  }
  .hint {
    left: 50%;
    top: 42%;
    transform: translate(-50%, -50%);
    text-align: center;
    padding: 20px 30px;
    pointer-events: none;
  }
  .hint .display {
    font-size: 30px;
    margin: 0 0 6px;
  }
</style>

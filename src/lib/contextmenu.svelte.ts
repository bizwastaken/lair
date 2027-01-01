// Right-click menus. Anything can call `showMenu(e, items)` from an oncontextmenu
// handler; <ContextMenu /> in App.svelte draws it. Places without a menu of their own
// get one from `pointMenu`, which looks at what is under the pointer.
import { app } from './store.svelte';
import { api } from './api';
import { fmtLong, sameDay, type GDate } from './calendar';
import { tv } from '../modules/vtt/tv.svelte';
import { moduleForTool } from './modules/core';
import { panes } from './panes.svelte';
import { initiative } from './tools/initiative.svelte';
import { noteFile } from './noteFile';
import { isMac } from './shortcuts.svelte';
import { saveWaiting } from './unsaved';
import type { PageSummary } from './types';
import { cardTypeIds } from './seed';
import { isPartyMember } from './noteFolders';
import { placeTool, showTool, wideTool, workspace, type Tool } from './toolkit.svelte';

export interface MenuItem {
  label?: string;
  icon?: string;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  /** A thin divider instead of an item. */
  sep?: boolean;
  /** A heading that says what the menu is about. `icon` and `hint` go with it. */
  head?: string;
  /** A row of small buttons, for things done often. */
  quick?: MenuItem[];
  /** A row of colours. An empty colour is "no colour". */
  colours?: { value: string; label: string; colour: string; on: boolean }[];
  pick?: (value: string) => void;
  /** Opens beside this item. */
  sub?: MenuItem[];
  /** Ticked. A function is read again after each click, for items that keep the menu open. */
  on?: boolean | (() => boolean);
  /** Stay open after a click, to tick several. */
  keep?: boolean;
  /** Keep the menu open and ask "Sure?" first. */
  confirm?: boolean;
  run?: () => void | Promise<void>;
}

class MenuState {
  open = $state.raw<{ pane?: string; toggle?: string; x: number; y: number; items: MenuItem[] } | null>(null);
}
export const menu = new MenuState();

export function showMenu(e: MouseEvent, items: MenuItem[]) {
  e.preventDefault();
  e.stopPropagation();
  showMenuAt(e.target as Node, e, items);
}

/** Keyboard and pointer menus use the same viewport coordinates, including in a detached pane. */
export function showMenuAt(anchor: Node, at: {clientX:number; clientY:number}, items: MenuItem[], toggle?: string) {
  if (!items.length) return;
  // Some places add their own items above a page's menu. Its heading still comes first.
  const head = items.findIndex((it) => it.head);
  if (head > 0) items = [items[head], ...items.filter((_, i) => i !== head)];
  menu.open = { pane:anchor?.ownerDocument?.body.dataset.pane, x: at.clientX, y: at.clientY, items, toggle };
}

export function closeMenu() {
  menu.open = null;
}

export async function copy(text: string, clipboard = navigator.clipboard) {
  try {
    await clipboard.writeText(text);
    app.notify('Copied.');
  } catch {
    app.notify('Could not reach the clipboard.', 'error');
  }
}

/** Put a picture on the players' TV. Empty while the VTT is switched off. */
export function tvPicture(src: string, title = ''): MenuItem[] {
  return src && app.moduleOn('vtt') ? [{ label: 'Show on player screen', icon: 'monitor', run: () => tv.push({ kind: 'picture', src, title }) }] : [];
}

async function fight(id: string) {
  const world = app.worldPath, page = await api.getPage(id);
  if (!page || world !== app.worldPath) return;
  initiative.addFromPage(page, isPartyMember(page.subtype) ? 'party' : 'foe');
  app.notify(page.title + ' added to initiative.');
}

async function showFile(id: string) {
  const world = app.worldPath;
  // The note may be open with words that aren't saved yet.
  await saveWaiting();
  try {
    const page = await api.getPage(id);
    if (!page || world !== app.worldPath) return;
    await api.showNoteFile(page.title, noteFile(page, app.typeById.get(page.type_id)?.name));
    app.notify('This file is a copy. To change the note, edit it in Gamemaster.');
  } catch { app.notify('Could not show the file for this note.', 'error'); }
}

/** The menu for a page wherever it appears: sidebar rows, links, cards. A locked page can't be changed from it. */
export function pageMenu(id: string, locked = false): MenuItem[] {
  const p = app.pageById.get(id);
  if (!p) return [];
  const type = app.typeById.get(p.type_id);
  const ids = cardTypeIds(app.types);
  const fighter = p.type_id === ids.get('character') || p.type_id === ids.get('creature');
  return [
    { head: p.title, icon: type?.icon, hint: p.subtype || type?.name },
    { label: 'Open', icon: 'file-text', run: () => app.go({ name: 'page', id }) },
    { label: 'Open beside', icon: 'columns-2', hint: 'Ctrl click', run: () => app.openSplit(id) },
    { label: 'Open in its own window', icon: 'popout', run: () => app.popNote(id) },
    ...(app.moduleOn('webs') ? [{ label: 'Show connections', icon: 'network', run: () => app.go({ name: 'graph', tab: 'all', focus: id }) }] : []),
    { sep: true },
    ...tvPicture(app.asset(p.banner), p.title),
    ...(fighter && app.moduleOn('initiative') && !initiative.combat.list.some((x) => x.page === id)
      ? [{ label: 'Add to initiative', icon: 'swords', run: () => fight(id) }] : []),
    { sep: true },
    { label: `New ${type?.name.toLowerCase() ?? 'page'} inside`, icon: 'plus', run: () => void app.newPage(p.type_id, '', { parent_id: id }) },
    ...(locked ? [] : [{ label: 'Rename', icon: 'pencil', run: () => app.renameNote(id) }, {
      label: p.pinned ? 'Unpin from sidebar' : 'Pin to sidebar',
      icon: 'pin',
      run: async () => {
        const full = await api.getPage(id);
        if (full) await app.savePage({ ...full, pinned: !full.pinned });
      },
    }]),
    { label: 'Copy link', icon: 'link', run: () => copy(`[[${p.title}]]`) },
    ...(api.backend === 'sqlite' ? [{ label: isMac ? 'Show in Finder' : 'Show in File Explorer', icon: 'folder-open', run: () => showFile(id) }] : []),
    ...(app.moduleOn('history') ? [{ label: 'Version history', icon: 'history', run: () => void (app.noteHistory = { page: id }) }] : []),
    ...(locked ? [] : [
      { sep: true },
      { label: 'Delete page', icon: 'trash-2', danger: true, confirm: app.prefs.confirmDelete, run: () => app.deletePage(id) },
    ]),
  ];
}

/** The menu for a day on any calendar, with the pages dated to it. */
export function dayMenu(d: GDate, pages: PageSummary[] = [], open?: () => void): MenuItem[] {
  return [
    { head: fmtLong(app.calendar, d), icon: 'calendar-days' },
    ...(open ? [{ label: 'Open day', icon: 'calendar-days', run: open }] : []),
    { label: 'New event on this day', icon: 'plus', run: () => void app.newEvent(d) },
    { label: 'Make this today', icon: 'sun', disabled: sameDay(d, app.today), run: () => void app.setToday(d) },
    ...(pages.length ? [{ sep: true }] : []),
    ...pages.slice(0, 12).map((p) => ({ label: p.title, icon: app.typeById.get(p.type_id)?.icon, run: () => app.go({ name: 'page', id: p.id }) })),
  ];
}

/** Menu for a [[link]] by title, which may not exist yet. */
export function linkMenu(title: string): MenuItem[] {
  const p = app.pageByTitle.get(title.toLowerCase());
  if (p) return pageMenu(p.id);
  return [
    { head: title, icon: 'link', hint: 'Not written yet' },
    { label: 'Create this note', icon: 'plus', run: () => void app.offerNote(title) },
    { label: 'Copy link', icon: 'link', run: () => copy(`[[${title}]]`) },
  ];
}

/** Where a tool can go. */
/** Opens a tool's own options, for the built-in tools that have some. */
export function optionsItem(name: string): MenuItem[] {
  const module = moduleForTool(name);
  return module?.options ? [{ label: 'Options', icon: 'sliders-horizontal', run: () => app.go({ name: 'settings', tab: 'core:' + module.id }) }] : [];
}
export function toolMenu(tool: Tool, name: string = tool.name): MenuItem[] {
  return [
    { head: name, icon: tool.icon },
    ...(wideTool(tool) ? [{ label: 'Open as a page', icon: 'file-text', run: () => workspace(tool) }] : []),
    { label: 'Open in the right sidebar', icon: 'panel-right', run: () => placeTool(tool, 'top') },
    // A tool has to be on screen before it can move to a window.
    { label: 'Open in its own window', icon: 'popout', run: () => { showTool(tool.name); setTimeout(() => { const p = panes.get(tool.name); if (p && !p.active()) p.toggle(); }, 60); } },
    ...optionsItem(tool.name),
  ];
}

/** For the empty parts of the app. */
export function anywhere(): MenuItem[] {
  return [
    { quick: [
      { label: 'Back', icon: 'arrow-left', disabled: !app.history.length, run: () => app.back() },
      { label: 'Forward', icon: 'move-right', disabled: !app.forwardStack.length, run: () => app.forward() },
      { label: 'Search', icon: 'search', run: () => void (app.paletteOpen = true) },
      { label: 'New note', icon: 'plus', run: () => app.quickCreate() },
    ] },
    { sep: true },
    { label: 'Dashboard', icon: 'layout-dashboard', run: () => app.go({ name: 'home' }) },
    { label: 'Reopen closed tab', icon: 'rotate-ccw', disabled: !app.tabs.closed.length, run: () => app.reopenTab() },
    { label: 'Settings', icon: 'settings', run: () => app.go({ name: 'settings' }) },
  ];
}

type Field = HTMLInputElement | HTMLTextAreaElement;
/** Cut, copy and paste for a text box. */
function fieldMenu(field: Field): MenuItem[] {
  const doc = field.ownerDocument;
  const fixed = field.readOnly || field.disabled;
  // Number boxes don't say what is selected, so everything is offered there.
  const some = field.selectionStart === null || field.selectionStart !== field.selectionEnd;
  const act = (command: string) => () => { field.focus(); doc.execCommand(command); };
  return [{ quick: [
    { label: 'Cut', icon: 'scissors', disabled: fixed || !some, run: act('cut') },
    { label: 'Copy', icon: 'copy', disabled: !some, run: act('copy') },
    { label: 'Paste', icon: 'clipboard-paste', disabled: fixed, run: async () => {
      try {
        const text = await doc.defaultView!.navigator.clipboard.readText();
        field.focus();
        // Typed in, so Ctrl Z takes it out again and the box saves as usual.
        doc.execCommand('insertText', false, text);
      } catch { app.notify('Press Ctrl V to paste here.'); }
    } },
    { label: 'Select all', icon: 'scan', disabled: !field.value, run: () => { field.focus(); field.select(); } },
  ] }];
}

/**
 * The menu for whatever is under the pointer: a text box, selected text, a link or a page.
 * `rest` is what the place itself offers when it is none of those.
 */
export function pointMenu(e: MouseEvent, rest: () => MenuItem[]) {
  const el = e.target as HTMLElement;
  if (e.defaultPrevented || !el.closest) return;
  const field = el.closest<Field>('input, textarea');
  if (field) {
    if (/^(checkbox|radio|range|color|file|button|submit)$/.test(field.type)) return void e.preventDefault();
    // The system menu is the only one that can suggest spellings. It also shows above a modal
    // window, and leaves a panel open that would close on a click outside it.
    if (app.prefs.spellcheck || el.closest('dialog, [popover]')) return;
    return showMenu(e, fieldMenu(field));
  }
  if (el.closest('select')) return;
  if (el.closest('dialog, [popover]')) return void e.preventDefault();
  const link = el.closest<HTMLElement>('a[data-title], button[data-title], [data-preview], [data-about]');
  const { title, preview, about: id } = link?.dataset ?? {};
  const about = title ? linkMenu(title) : preview || id ? pageMenu((preview || id)!) : [];
  const chosen = el.ownerDocument.getSelection();
  const text = chosen && !chosen.isCollapsed && chosen.containsNode(el, true) ? chosen.toString().trim() : '';
  const copying: MenuItem[] = text ? [{ label: 'Copy selected text', icon: 'copy', hint: 'Ctrl C', run: () => copy(text, el.ownerDocument.defaultView!.navigator.clipboard) }, { sep: true }] : [];
  showMenu(e, [...copying, ...(about.length ? about : rest())]);
}

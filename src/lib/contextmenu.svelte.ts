// Right-click menus. Anything can call `showMenu(e, items)` from an oncontextmenu
// handler; <ContextMenu /> in App.svelte draws it.
import { app } from './store.svelte';
import { api } from './api';
import { sameDay, type GDate } from './calendar';
import { tv } from '../modules/vtt/tv.svelte';

export interface MenuItem {
  label?: string;
  icon?: string;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  /** A thin divider instead of an item. */
  sep?: boolean;
  /** Keep the menu open and ask "Sure?" first. */
  confirm?: boolean;
  run?: () => void | Promise<void>;
}

class MenuState {
  open = $state<{ pane?: string; x: number; y: number; items: MenuItem[] } | null>(null);
}
export const menu = new MenuState();

export function showMenu(e: MouseEvent, items: MenuItem[]) {
  e.preventDefault();
  e.stopPropagation();
  menu.open = { pane:(e.target as Node)?.ownerDocument?.body.dataset.pane, x: e.clientX, y: e.clientY, items };
}

export function closeMenu() {
  menu.open = null;
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    app.notify('Copied.');
  } catch {
    app.notify('Could not reach the clipboard.', 'error');
  }
}

/** Put a picture on the players' TV. Empty while the VTT is switched off. */
export function tvPicture(src: string, title = ''): MenuItem[] {
  return src && app.moduleOn('vtt') ? [{ label: 'Show picture on TV', icon: 'monitor', run: () => tv.push({ kind: 'picture', src, title }) }] : [];
}

/** The menu for a page wherever it appears: sidebar rows, links, cards. */
export function pageMenu(id: string): MenuItem[] {
  const p = app.pageById.get(id);
  if (!p) return [];
  const type = app.typeById.get(p.type_id);
  return [
    { label: 'Open', icon: 'file-text', run: () => app.go({ name: 'page', id }) },
    { label: 'Open beside', icon: 'columns-2', hint: 'Ctrl click', run: () => app.openSplit(id) },
    ...(app.moduleOn('webs') ? [{ label: 'Show connections', icon: 'network', run: () => app.go({ name: 'graph', tab: 'all', focus: id }) }] : []),
    { label: 'Show to players', icon: 'eye', run: () => void (app.playerView = id) },
    ...tvPicture(app.asset(p.banner), p.title),
    { sep: true },
    { label: `New ${type?.name.toLowerCase() ?? 'page'} inside`, icon: 'plus', run: () => void app.newPage(p.type_id, '', { parent_id: id }) },
    {
      label: p.pinned ? 'Unpin' : 'Pin to sidebar',
      icon: 'pin',
      run: async () => {
        const full = await api.getPage(id);
        if (full) await app.savePage({ ...full, pinned: !full.pinned });
      },
    },
    { label: 'Copy link', icon: 'link', hint: `[[${p.title}]]`, run: () => copy(`[[${p.title}]]`) },
    { sep: true },
    { label: 'Delete page', icon: 'trash-2', danger: true, confirm: app.prefs.confirmDelete, run: () => app.deletePage(id) },
  ];
}

/** The menu for a day on any calendar. */
export function dayMenu(d: GDate, open?: () => void): MenuItem[] {
  return [
    ...(open ? [{ label: 'Open day', icon: 'calendar-days', run: open }] : []),
    { label: 'New event', icon: 'plus', run: () => void app.newEvent(d) },
    { label: 'Make this today', icon: 'check', disabled: sameDay(d, app.today), run: () => void app.setToday(d) },
  ];
}

/** Menu for a [[link]] by title, which may not exist yet. */
export function linkMenu(title: string): MenuItem[] {
  const p = app.pageByTitle.get(title.toLowerCase());
  if (p) return pageMenu(p.id);
  return [
    { label: `Create “${title}”`, icon: 'plus', run: () => app.openTitle(title) },
    { label: 'Copy link', icon: 'link', run: () => copy(`[[${title}]]`) },
  ];
}

// A reference drawer on the right of the window: a stat block, a rule or a spell.
import type { Entry } from './compendium.svelte';

class Drawer {
  item = $state<null | { kind: 'entry'; entry: Entry } | { kind: 'rule'; title: string; category: string; text: string }>(null);
  showEntry(entry: Entry) {
    this.item = { kind: 'entry', entry };
  }
  async showRule(title: string, category: string, url: string) {
    let text = '';
    try {
      text = await (await fetch(url)).text();
    } catch {
      text = 'This rule could not be read from the library folder.';
    }
    // Drop the frontmatter, the repeated title and the vault's breadcrumb callout.
    const body = text
      .replace(/^---[\s\S]*?---\s*/, '')
      .replace(/^#\s+.*\n+/, '')
      .replace(/^> \[!rules[^\n]*\n(?:>[^\n]*\n)*\s*/, '');
    this.item = { kind: 'rule', title, category, text: body };
  }
  close() {
    this.item = null;
  }
}

export const drawer = new Drawer();

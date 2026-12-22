// A reference drawer on the right of the window: a stat block, a rule or a spell.
import {isOpen,inspectCreature} from '../toolkit.svelte';
import {activePane} from '../panes.svelte';
import {ruleBody} from './ruleSearch';
import type { Entry } from './compendium.svelte';

class Drawer {
  private request=0;
  owner=$state<string>();
  item = $state<null | { kind: 'entry'; entry: Entry } | { kind: 'rule'; title: string; category: string; text: string }>(null);
  showEntry(entry: Entry) {
    if(entry.kind==='monster'&&isOpen('Creatures')){this.close();inspectCreature(entry.slug);return}
    this.request++;
    this.owner=activePane();
    this.item = { kind: 'entry', entry };
  }
  async showRule(title: string, category: string, url: string) {
    this.item=null;
    this.owner=activePane();
    const ticket=++this.request;
    let text = '';
    try {
      const response=await fetch(url);
      if(!response.ok)throw Error();
      text=await response.text();
    } catch {
      text = 'This rule could not be read from the library folder.';
    }
    if(ticket!==this.request)return;
    this.item = { kind: 'rule', title, category, text: ruleBody(text) };
  }
  close() {
    this.request++;
    this.owner=undefined;
    this.item = null;
  }
}

export const drawer = new Drawer();

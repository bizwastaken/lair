import { api } from '../api';
import type { Combat } from './initiative.svelte';
import { turnOrder } from './turnOrder';
import type { WebMember } from './webParty';
import type { BagChange } from './partyBags';

/** From the desktop app when the website no longer knows this computer. */
const LOST = 'Wayfarer disconnected this computer';

/** What the tracker does when players' news arrives. */
export interface Listener {
  party(members: WebMember[]): void;
  /** Totals so far. `done` when nobody is left to roll. */
  rolls(values: Record<string, number>): { done: boolean; totals: Record<string, number> };
  active(): boolean;
  /** The fight players follow, if one is under way. */
  fight(): Combat | undefined;
  /** Save the campaign with the world. */
  remember(campaign: string): void;
}

class Wayfarer {
  code = $state('');
  /** This computer is approved. Kept by the desktop app, so it survives a restart. */
  connected = $state(false);
  campaigns = $state<{id:string; name:string; capabilities?:{editInventory?:boolean}}[]>([]);
  linked = $state('');
  status = $state('');
  busy = $state(false);
  /** The campaign's characters and their summons, as the website last sent them. */
  party = $state.raw<WebMember[]>([]);
  /** The campaign's players have arrived since it was chosen. */
  heard = $state(false);
  /** Characters asked to roll, and the totals they sent. */
  asked = $state.raw<string[]>([]);
  rolls = $state.raw<Record<string, number>>({});
  /** Trouble hearing from players, separate from publishing the order. */
  trouble = $state('');
  listener: Listener | null = null;
  /** The Wayfarer pop-up is open somewhere. It asks about notes itself. */
  open = $state(0);
  /** Characters whose note the DM will choose later. Asked again on the next connection. */
  later = $state.raw<string[]>([]);
  /** Characters the DM took out of Initiative, so they don't walk back in. */
  leftOut = new Set<string>();
  private request = '';
  private revision = '';
  private timer: ReturnType<typeof setTimeout> | undefined;
  private approval: ReturnType<typeof setTimeout> | undefined;
  /** Replies asked for before a fight began or ended are out of date. */
  private epoch = 0;
  private secret = '';
  private wanted = '';
  /** Reconnected by itself, so it doesn't choose a campaign for the DM. */
  private quiet = false;
  private published = '';
  private generation = 0;
  private queue = Promise.resolve();

  /** Pick up this computer's connection, and the campaign this world last used. */
  async resume(campaign = '', later: string[] = []) {
    if (api.backend !== 'sqlite') return;
    this.wanted = campaign;
    this.later = later;
    const generation = this.generation;
    try {
      const { connected } = await api.wayfarer('saved');
      if (generation !== this.generation || !connected) return;
      this.connected = this.quiet = true;
      await this.load();
    } catch (e) {
      if (generation === this.generation) this.status = String(e);
    }
  }

  /** Ask for a code, open its approval page, and carry on once it is approved. */
  async connect() {
    if (this.connected) return this.load();
    const generation = this.generation;
    this.busy = true;
    this.quiet = false;
    this.later = [];
    this.status = '';
    try {
      const reply = await api.wayfarer('start');
      if (generation !== this.generation) return;
      if (!reply.userCode?.match(/^[A-F0-9]{10}$/) || !reply.deviceSecret) throw Error('Invalid pairing code');
      this.code = reply.userCode;
      this.secret = reply.deviceSecret;
      this.status = 'Waiting for you to approve it.';
      this.awaitApproval();
      await api.openWayfarer(this.code).catch(() => {});
    } catch (e) {
      if (generation === this.generation) this.status = String(e);
    } finally { if (generation === this.generation) this.busy = false; }
  }

  private awaitApproval() {
    clearTimeout(this.approval);
    const generation = this.generation;
    this.approval = setTimeout(async () => {
      try {
        const reply = await api.wayfarer('poll', { deviceSecret:this.secret });
        if (generation !== this.generation) {
          // Cancelled while the approval was on its way back.
          if (reply.connected && !this.connected) void api.wayfarer('disconnect').catch(() => {});
          return;
        }
        if (reply.expired) {
          this.code = this.secret = '';
          this.status = 'That code ran out. Connect again for a new one.';
          return;
        }
        if (reply.connected) {
          this.code = this.secret = '';
          this.connected = true;
          await this.load();
          return;
        }
        this.status = 'Waiting for you to approve it.';
      } catch (e) {
        if (generation !== this.generation) return;
        this.status = 'Still waiting. ' + String(e);
      }
      this.awaitApproval();
    }, 4000);
  }

  /** Find the DM's campaigns, then rejoin the one this world uses. Keeps trying while offline. */
  async load() {
    clearTimeout(this.approval);
    const generation = this.generation;
    this.busy = true;
    try {
      const result = await this.call('campaigns');
      if (generation !== this.generation) return;
      this.campaigns = (result.campaigns ?? []).filter(c => ['owner','dm'].includes(c.role));
      this.status = this.campaigns.length ? '' : 'You don’t run a campaign on Wayfarer yet.';
      const known = this.campaigns.find(c => c.id === this.wanted) ?? (!this.quiet && this.campaigns.length === 1 ? this.campaigns[0] : null);
      if (known) this.link(known.id);
    } catch (e) {
      if (generation !== this.generation) return;
      this.status = String(e);
      this.approval = setTimeout(() => void this.load(), 20000);
    } finally { if (generation === this.generation) this.busy = false; }
  }

  /** Every call after pairing. Returns to the first step when the website has dropped this computer. */
  private async call(...[action, params]: Parameters<typeof api.wayfarer>) {
    const generation = this.generation;
    try { return await api.wayfarer(action, params); }
    catch (e) {
      if (generation === this.generation && String(e).includes(LOST)) {
        this.reset();
        this.status = String(e);
      }
      throw e;
    }
  }

  link(id:string) {
    if (!this.campaigns.some(c => c.id === id)) return;
    this.linked = id;
    this.status = 'Connected';
    if (this.wanted !== id) {
      this.wanted = id;
      this.listener?.remember(id);
    }
    const fight = this.listener?.fight();
    if (fight) this.update(fight);
    this.listen();
  }

  /** Back to the list of campaigns, still connected. */
  unlink() {
    const campaigns = this.campaigns, wanted = this.wanted;
    this.reset();
    this.connected = true;
    this.campaigns = campaigns;
    this.wanted = wanted;
  }

  /** The website dropped this computer, so the DM has to connect it again. */
  get lost() { return this.status.includes(LOST); }

  /** The last update didn't go out, players can't be heard, or the connection was dropped. */
  get broken() { return this.lost || !!this.linked && (this.status.startsWith('Sync failed') || this.trouble.startsWith('Can’t hear')); }

  /** Waiting on at least one player. */
  get waiting() { return this.asked.filter(id => this.rolls[id] === undefined); }

  /** Players have been asked for this fight. */
  get requested() { return !!this.request; }

  /** Prompt these characters' players on the website. */
  async ask(characters:string[]) {
    const id = this.linked;
    if (!id || !characters.length) return;
    const generation = this.generation, epoch = ++this.epoch;
    // A new fight clears whatever an unfinished one left on the players' screens.
    if (!this.listener?.active()) {
      await this.call('publish', { id, order:{ running:false } });
      this.published = '';
    }
    const reply = await this.call('ask', { id, characters });
    if (generation !== this.generation) return;
    if (epoch !== this.epoch) {
      if (reply.id) void this.call('cancel', { id, requestId:reply.id }).catch(() => {});
      return;
    }
    if (!reply.id) throw Error('Wayfarer did not start the request');
    this.request = reply.id;
    this.rolls = {};
    this.asked = reply.characters ?? characters;
    this.listen();
  }

  /** One character's items and coins, from their saved sheet. */
  inventory(character:string) { return this.call('inventory', { id:this.linked, character }); }

  /** The website lets the DM change items and coins from here. */
  get canChange() { return !!this.campaigns.find(c => c.id === this.linked)?.capabilities?.editInventory; }

  /** Change one character's items or coins. Answers with the inventory as saved. */
  change(character:string, change:BagChange) { return this.call('change', { id:this.linked, character, change }); }

  /** Close the request with the totals the fight is using. Late players can no longer roll. */
  async settle(totals:Record<string,number>) {
    const { linked:id, request:requestId, generation } = this;
    if (!id || !requestId || !this.asked.length) return;
    this.asked = [];
    try { await this.call('commit', { id, requestId, values:totals }); }
    catch (e) { if (generation === this.generation) this.trouble = 'Players may still see the roll request. ' + String(e); }
  }

  /** The fight is over, or the DM stopped waiting before anyone rolled. */
  close() {
    this.epoch++;
    this.asked = [];
    this.rolls = {};
    const { linked:id, request:requestId } = this;
    this.request = '';
    if (id && requestId) void this.call('cancel', { id, requestId }).catch(() => {});
  }

  /** Check for news now, then keep checking while linked. */
  private listen() {
    clearTimeout(this.timer);
    if (!this.linked) return;
    const generation = this.generation;
    this.timer = setTimeout(async () => {
      const heard = await this.hear();
      if (generation !== this.generation) return;
      const wait = !heard ? 10000 : this.asked.length ? 2000 : this.listener?.active() ? 4000 : 15000;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.listen(), wait);
    }, 0);
  }

  private async hear() {
    const { linked:id, generation, epoch, request:requestId } = this;
    try {
      const [party, reply] = await Promise.all([
        this.call('party', { id, revision:this.revision }),
        this.asked.length ? this.call('rolls', { id, requestId }) : null,
      ]);
      if (generation !== this.generation) return false;
      this.trouble = '';
      this.heard = true;
      if (epoch !== this.epoch) return true;
      if (!party.unchanged) {
        this.revision = party.revision ?? '';
        this.party = party.party ?? [];
        this.listener?.party(this.party);
      }
      if (reply && requestId === this.request) {
        if (reply.closed) {
          this.asked = [];
          this.trouble = 'The roll request expired. Send another if any rolls are missing.';
        } else {
          this.rolls = reply.values ?? {};
          const result = this.listener?.rolls(this.rolls);
          if (result?.done) await this.settle(result.totals);
        }
      }
      return true;
    } catch (e) {
      if (generation === this.generation) this.trouble = 'Can’t hear from players. Trying again. ' + String(e);
      return false;
    }
  }

  update(combat:Combat) {
    const id = this.linked;
    if (!id) return;
    const order = turnOrder(combat);
    const generation = this.generation;
    const key = JSON.stringify(order);
    this.queue = this.queue.then(async () => {
      if (generation !== this.generation || key === this.published) return;
      this.status = 'Updating…';
      try {
        const reply = await this.call('publish', { id, order });
        if (generation !== this.generation) return;
        if (!reply.ok) throw Error('Update failed');
        this.published = key;
        this.status = order.running ? 'Turn order synced' : 'Turn order cleared';
      } catch (e) {
        if (generation === this.generation) {
          this.published = '';
          this.status = 'Sync failed. ' + String(e);
        }
      }
    });
  }

  /** Clear this world's link. The computer stays connected. */
  reset() {
    this.close();
    clearTimeout(this.timer);
    clearTimeout(this.approval);
    this.generation++;
    this.party = [];
    this.later = [];
    this.leftOut.clear();
    this.heard = false;
    this.revision = this.trouble = '';
    this.linked = this.code = this.secret = this.published = this.status = '';
    this.campaigns = [];
    this.busy = this.connected = this.quiet = false;
  }

  /** Forget this computer's connection, here and on the website. */
  disconnect() {
    const connected = this.connected;
    this.reset();
    if (connected) void api.wayfarer('disconnect').catch(() => {});
  }
}
export const wayfarer = new Wayfarer();

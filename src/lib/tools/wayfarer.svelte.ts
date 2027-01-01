import {cropPortrait} from './portraitCrop';
import type {PortraitCrop} from './webParty';
import { beforeClosing } from '../unsaved';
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
  portraits(): void;
  /** Totals so far. `done` when nobody is left to roll. */
  rolls(values: Record<string, number>): { done: boolean; totals: Record<string, number> };
  active(): boolean;
  /** The fight players follow, or the one on screen when none is under way. */
  current(): Combat;
  /** Save the campaign with the world. */
  remember(campaign: string): Promise<void>;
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

  private retryDelay = 5000;
  private latest = '';
  /** What still has to reach the disk before the app closes. */
  private saving: Promise<unknown> = Promise.resolve();

  constructor() {
    beforeClosing(() => this.saving);
  }

  private keep(job: Promise<unknown> | undefined) {
    this.saving = Promise.all([this.saving, job]).catch(() => {});
  }

  /** The next wait after a failure: 5 seconds, doubling up to a minute. */
  private backOff() {
    const wait = this.retryDelay;
    this.retryDelay = Math.min(wait * 2, 60000);
    return wait;
  }

  /** Pick up this computer's connection, and the campaign this world last used. */
  async resume(campaign = '', later: string[] = [], old?: { world: string; key: string }) {
    if (api.backend !== 'sqlite') return;
    this.wanted = campaign;
    this.later = later;
    const generation = this.generation;
    try {
      const reply = await api.wayfarer('saved', old);
      if (generation !== this.generation || !reply.connected) return;
      // An earlier version kept the campaign with the login.
      if (!campaign && reply.campaign) {
        this.wanted = reply.campaign;
        this.keep(this.listener?.remember(reply.campaign));
      }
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

  private awaitApproval(wait = 4000) {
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
        this.retryDelay = 5000;
        this.status = 'Waiting for you to approve it.';
      } catch (e) {
        if (generation !== this.generation) return;
        this.status = 'Still waiting. ' + String(e);
        this.awaitApproval(this.backOff());
        return;
      }
      this.awaitApproval();
    }, wait);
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
      this.retryDelay = 5000;
      const known = this.campaigns.find(c => c.id === this.wanted) ?? (!this.quiet && this.campaigns.length === 1 ? this.campaigns[0] : null);
      if (known) return this.link(known.id);
      this.status = !this.campaigns.length ? 'You don’t run a campaign on Wayfarer yet.'
        : this.quiet && this.wanted ? 'The campaign used here is no longer available. Choose another.' : '';
    } catch (e) {
      if (generation !== this.generation) return;
      this.status = String(e) + '. Retrying automatically…';
      this.approval = setTimeout(() => void this.load(), this.backOff());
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
      } else if (generation === this.generation && this.linked && params?.id === this.linked && /Wayfarer returned 403\b/.test(String(e))) {
        // This computer is still connected, but no longer runs this campaign.
        const id = this.linked;
        this.unlink();
        this.campaigns = this.campaigns.filter(c => c.id !== id);
        this.status = 'You no longer run that campaign on Wayfarer.';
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
      this.keep(this.listener?.remember(id));
    }
    const fight = this.listener?.current();
    if (fight?.started) this.update(fight);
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

  // Share a single download across matching notes and polls. Failed requests can retry.
  portraitFailures = $state.raw<string[]>([]);
  private pictures = new Map<string, Promise<string>>();
  picture(source:string, world:string, crop?:PortraitCrop|null) {
    const cache=this.pictures;
    const key=JSON.stringify([world,this.linked,source,crop]);
    const existing=cache.get(key);
    if(existing)return existing;
    const id=this.linked;
    const pending=this.call('portrait', {id,portrait:source,world,includeSource:!!crop})
      .then(async reply=>{
        if(!reply.picture)throw Error('Missing portrait');
        if(!crop)return reply.picture;
        if(!reply.data)throw Error('Missing source portrait');
        const portrait=await cropPortrait(reply.data,crop);
        const saved=await this.call('portrait',{id,portrait,world});
        if(!saved.picture)throw Error('Could not save crop');
        return saved.picture;
      }).catch(error=>{cache.delete(key);throw error});
    cache.set(key,pending);
    return pending;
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
    const timer = this.timer = setTimeout(async () => {
      const heard = await this.hear();
      if (generation !== this.generation||timer!==this.timer) return;
      const wait = !heard ? 10000 : this.asked.length ? 2000 : this.listener?.active() ? 4000 : 15000;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.listen(), wait);
    }, 0);
  }

  private async hear() {
    const { linked:id, generation, epoch, request:requestId } = this;
    // Apply submitted totals immediately, independently of the larger sheet download.
    const readRolls=async()=>{
      if(!this.asked.length)return;
      const reply=await this.call('rolls',{id,requestId});
      if(generation!==this.generation||epoch!==this.epoch||requestId!==this.request||!this.asked.length)return;
      if(reply.closed){
        this.asked=[];
        return 'The roll request expired. Send another if any rolls are missing.';
      }
      this.rolls=reply.values??{};
      const result=this.listener?.rolls(this.rolls);
      if(result?.done)await this.settle(result.totals);
    };
    try {
      const [party, message] = await Promise.all([
        this.call('party', { id, revision:this.revision }),
        readRolls(),
      ]);
      if (generation !== this.generation || epoch !== this.epoch) return false;
      this.trouble = message??'';
      this.heard = true;
      if (this.status.startsWith('Sync failed') && this.listener) this.update(this.listener.current());
      if (!party.unchanged) {
        this.revision = party.revision ?? '';
        this.party = party.party ?? [];
        this.listener?.party(this.party);
      }
      // A failed picture can retry even when the sheet hasn't changed.
      this.listener?.portraits();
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
    this.latest = key;
    this.queue = this.queue.then(async () => {
      if (generation !== this.generation || key !== this.latest || key === this.published) return;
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
          this.status = 'Sync failed. Retrying automatically…';
        }
      }
    });
  }

  /** Clear this world's link. The computer stays connected. */
  reset() {
    this.latest = '';
    this.retryDelay = 5000;
    this.close();
    clearTimeout(this.timer);
    clearTimeout(this.approval);
    this.generation++;
    this.party = [];
    this.later = [];
    this.leftOut.clear();
    this.pictures = new Map();
    this.portraitFailures = [];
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
    if (connected) this.keep(api.wayfarer('disconnect'));
  }
}
export const wayfarer = new Wayfarer();

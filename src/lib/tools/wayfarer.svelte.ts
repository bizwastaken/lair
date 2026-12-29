import { app } from '../store.svelte';
import { beforeClosing } from '../unsaved';
import { api } from '../api';
import type { Combat } from './initiative.svelte';
import { turnOrder } from './turnOrder';
import type { WebMember } from './webParty';
import type { BagChange } from './partyBags';

/** What the tracker does when players' news arrives. */
export interface Listener {
  party(members: WebMember[]): void;
  portraits(): void;
  /** Totals so far. `done` when nobody is left to roll. */
  rolls(values: Record<string, number>): { done: boolean; totals: Record<string, number> };
  active(): boolean;
  current(): Combat;
}

class Wayfarer {
  code = $state('');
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
  private token = '';
  private published = '';
  private generation = 0;
  private queue = Promise.resolve();

  private restoring = '';
  private retryDelay = 5000;
  private latest = '';
  private credentials = Promise.resolve();

  constructor() {
    beforeClosing(() => this.credentials);
  }

  private credential(action:'remember'|'forget', id = '') {
    const world = app.worldPath;
    if (!world || api.backend !== 'sqlite') return;
    const key = app.settings.wayfarerLoginKey;
    if (action === 'forget' && !key) return;
    const token = this.token, generation = this.generation;
    const lookup = key || crypto.randomUUID();
    const ready = key ? Promise.resolve() : app.setSetting('wayfarerLoginKey', lookup);
    this.credentials = this.credentials.then(async () => {
      await ready;
      await api.wayfarer(action, { world, key:lookup, ...(id && { id, token }) });
    }).catch(() => {
      if (world !== app.worldPath) return;
      if (action === 'forget') {
        void app.setSetting('wayfarerLoginKey', null).catch(() => app.notify('Could not forget this login. Revoke it in Wayfarer.', 'error'));
      } else if (generation === this.generation) {
        app.notify('Connected for this session. The device could not remember your Wayfarer login.', 'error');
      }
    });
  }

  async reconnect() {
    const world = app.worldPath, key = app.settings.wayfarerLoginKey;
    if (!world || !key || api.backend !== 'sqlite' || !app.moduleOn('wayfarer') || this.busy || this.linked || this.token || this.secret) return;
    const generation = this.generation;
    this.busy = true;
    this.status = 'Checking the saved Wayfarer login…';
    try {
      await this.credentials;
      if (generation !== this.generation) return;
      const login = await api.wayfarer('recall', {world, key});
      if (generation !== this.generation || world !== app.worldPath) return;
      if (!login.id || !login.token) { this.status = ''; return; }
      this.token = login.token;
      this.restoring = login.id;
      await this.connect();
    } catch {
      if (generation === this.generation) this.status = 'Could not read the saved login. Connect again to approve this device.';
    } finally {
      if (generation === this.generation) this.busy = false;
    }
  }

  private denied(error:unknown) {
    if (!/Wayfarer returned (401|403)\b/.test(String(error))) return false;
    this.reset();
    this.status = 'Wayfarer access has expired or was revoked. Connect again to approve this device.';
    return true;
  }

  async connect() {
    clearTimeout(this.approval);
    const generation = this.generation;
    this.busy = true;
    try {
      if (!this.secret && !this.token) {
        const reply = await api.wayfarer('start');
        if (generation !== this.generation) return;
        if (!reply.userCode?.match(/^[A-F0-9]{10}$/) || !reply.deviceSecret) throw Error('Invalid pairing code');
        this.code = reply.userCode;
        this.secret = reply.deviceSecret;
        this.status = 'Waiting for approval. The code lasts ten minutes.';
        this.watch();
        return;
      }
      if (!this.token) {
        const reply = await api.wayfarer('poll', { deviceSecret:this.secret });
        if (generation !== this.generation) return;
        if (reply.pending) { this.watch(); return; }
        if (!reply.token) throw Error('Approval failed');
        this.token = reply.token;
        this.code = this.secret = '';
      }
      const result = await api.wayfarer('campaigns', { token:this.token });
      if (generation !== this.generation) return;
      this.campaigns = (result.campaigns ?? []).filter(c => ['owner','dm'].includes(c.role));
      this.retryDelay = 5000;
      if (this.restoring) {
        if (this.campaigns.some(c => c.id === this.restoring) && this.listener) {
          this.link(this.restoring, this.listener.current());
        } else {
          this.reset();
          this.status = 'The previous campaign is no longer available. Connect again to choose a campaign.';
        }
        return;
      }
      this.status = this.campaigns.length ? 'Choose your campaign.' : 'No DM campaigns available.';
    } catch (e) {
      if (generation !== this.generation) return;
      if (this.denied(e)) return;
      this.status = String(e);
      // Wayfarer no longer knows this code, so the next try needs a new one.
      if (this.secret && this.status.includes('410')) {
        this.code = this.secret = '';
        this.status = 'The code expired. Connect again for a new one.';
      } else if (this.token || this.secret) {
        this.status = 'Wayfarer is unavailable. Retrying automatically…';
        this.watch();
        this.retryDelay = Math.min(this.retryDelay * 2, 60000);
      }
    } finally { if (generation === this.generation) this.busy = false; }
  }

  /** Notice the approval without the DM coming back to press a button. */
  private watch() {
    clearTimeout(this.approval);
    const generation = this.generation;
    this.approval = setTimeout(async () => {
      if (generation === this.generation && !this.linked && !this.busy) await this.connect();
    }, this.retryDelay);
  }

  link(id:string, combat:Combat) {
    if (!this.campaigns.some(c => c.id === id)) return;
    if (!this.restoring) this.credential('remember', id);
    this.restoring = '';
    this.linked = id;
    this.status = 'Connected';
    if (combat.started) this.update(combat);
    this.listen();
  }

  /** Linked, but the last update didn't go out or players can't be heard. */
  get broken() { return !!this.linked && (this.status.startsWith('Sync failed') || this.trouble.startsWith('Can’t hear')); }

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
      await api.wayfarer('publish', { id, token:this.token, order:{ running:false } });
      this.published = '';
    }
    const reply = await api.wayfarer('ask', { id, token:this.token, characters });
    if (generation !== this.generation) return;
    if (epoch !== this.epoch) {
      if (reply.id) void api.wayfarer('cancel', { id, token:this.token, requestId:reply.id }).catch(() => {});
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
  picture(source:string, world:string) {
    const cache=this.pictures;
    const existing=cache.get(source);
    if(existing)return existing;
    const pending=api.wayfarer('portrait', { id:this.linked, token:this.token, portrait:source, world })
      .then(reply=>{
        if(!reply.picture)throw Error('Missing portrait');
        return reply.picture;
      }).catch(error=>{cache.delete(source);throw error});
    cache.set(source,pending);
    return pending;
  }

  /** One character's items and coins, from their saved sheet. */
  inventory(character:string) { return api.wayfarer('inventory', { id:this.linked, token:this.token, character }); }

  /** The website lets the DM change items and coins from here. */
  get canChange() { return !!this.campaigns.find(c => c.id === this.linked)?.capabilities?.editInventory; }

  /** Change one character's items or coins. Answers with the inventory as saved. */
  change(character:string, change:BagChange) { return api.wayfarer('change', { id:this.linked, token:this.token, character, change }); }

  /** Close the request with the totals the fight is using. Late players can no longer roll. */
  async settle(totals:Record<string,number>) {
    const { linked:id, token, request:requestId, generation } = this;
    if (!id || !requestId || !this.asked.length) return;
    this.asked = [];
    try { await api.wayfarer('commit', { id, token, requestId, values:totals }); }
    catch (e) { if (generation === this.generation) this.trouble = 'Players may still see the roll request. ' + String(e); }
  }

  /** The fight is over, or the DM stopped waiting before anyone rolled. */
  close() {
    this.epoch++;
    this.asked = [];
    this.rolls = {};
    const { linked:id, token, request:requestId } = this;
    this.request = '';
    if (id && requestId) void api.wayfarer('cancel', { id, token, requestId }).catch(() => {});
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
    const { linked:id, token, generation, epoch, request:requestId } = this;
    // Apply submitted totals immediately, independently of the larger sheet download.
    const readRolls=async()=>{
      if(!this.asked.length)return;
      const reply=await api.wayfarer('rolls',{id,token,requestId});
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
        api.wayfarer('party', { id, token, revision:this.revision }),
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
      if (generation === this.generation && !this.denied(e)) this.trouble = 'Can’t hear from players. Trying again. ' + String(e);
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
        const reply = await api.wayfarer('publish', { id, token:this.token, order });
        if (generation !== this.generation) return;
        if (!reply.ok) throw Error('Update failed');
        this.published = key;
        this.status = order.running ? 'Turn order synced' : 'Turn order cleared';
      } catch (e) {
        if (generation === this.generation && !this.denied(e)) {
          this.published = '';
          this.status = 'Sync failed. Retrying automatically…';
        }
      }
    });
  }

  reset(forget = true) {
    const token = this.token;
    if (forget) this.credential('forget');
    this.restoring = this.latest = '';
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
    this.token = this.linked = this.code = this.secret = this.published = this.status = '';
    this.campaigns = [];
    this.busy = false;
    if (forget && token) void api.wayfarer('disconnect', { token }).catch(() => {});
  }
}
export const wayfarer = new Wayfarer();

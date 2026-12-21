import { api } from '../api';
import type { Combat } from './initiative.svelte';
import { turnOrder } from './turnOrder';

class Wayfarer {
  code = $state('');
  campaigns = $state<{id:string; name:string}[]>([]);
  linked = $state('');
  status = $state('');
  busy = $state(false);
  private secret = '';
  private token = '';
  private published = '';
  private generation = 0;
  private queue = Promise.resolve();

  async connect() {
    const generation = this.generation;
    this.busy = true;
    try {
      if (!this.secret && !this.token) {
        const reply = await api.wayfarer('start');
        if (generation !== this.generation) return;
        if (!reply.userCode?.match(/^[A-F0-9]{10}$/) || !reply.deviceSecret) throw Error('Invalid pairing code');
        this.code = reply.userCode;
        this.secret = reply.deviceSecret;
        this.status = 'Approve in Wayfarer within ten minutes, then check approval.';
        return;
      }
      if (!this.token) {
        const reply = await api.wayfarer('poll', { deviceSecret:this.secret });
        if (generation !== this.generation) return;
        if (reply.pending) { this.status = 'Waiting for approval.'; return; }
        if (!reply.token) throw Error('Approval failed');
        this.token = reply.token;
        this.code = this.secret = '';
      }
      const result = await api.wayfarer('campaigns', { token:this.token });
      if (generation !== this.generation) return;
      this.campaigns = (result.campaigns ?? []).filter(c => ['owner','dm'].includes(c.role));
      this.status = this.campaigns.length ? 'Choose which campaign receives initiative.' : 'No DM campaigns available.';
    } catch (e) {
      if (generation === this.generation) this.status = String(e);
    } finally { if (generation === this.generation) this.busy = false; }
  }

  link(id:string, combat:Combat) {
    if (!this.campaigns.some(c => c.id === id)) return;
    this.linked = id;
    this.status = 'Ready for combat';
    if (combat.started) this.update(combat);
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
        const reply = await api.wayfarer('publish', { id, token:this.token, order });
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

  reset() {
    const token = this.token;
    this.generation++;
    this.token = this.linked = this.code = this.secret = this.published = this.status = '';
    this.campaigns = [];
    this.busy = false;
    if (token) void api.wayfarer('disconnect', { token }).catch(() => {});
  }
}
export const wayfarer = new Wayfarer();

// Initiative tracker state, shared by the Home widget and (later) the VTT module.
// Saved in the world's `initiative` setting so a paused fight survives a restart.
import {changesBetween,reverseChange,type Change} from './combatLog';
import {tickConditions,type TurnEdge,type Timers} from './conditionTimers';
import { wayfarer } from './wayfarer.svelte';
import { api } from '../api';
import { app } from '../store.svelte';
import type { Page } from '../types';
import { d } from './dice';
import { compendium, xpOf, vitals, type Entry } from './compendium.svelte';

export type Side = 'party' | 'foe' | 'ally';
export interface Combatant {
  id: string;
  name: string;
  side: Side;
  init: number | null;
  bonus: number;
  order?: number;
  hp: number;
  max: number;
  temp: number;
  ac: number;
  conditions: string[];
  timers?:Timers;
  /** Compendium slug for the stat block, or the Lair page it came from. */
  cr?:string;
  xp?:number;
  level?:number;
  slug?: string;
  page?: string;
  hidden?: boolean;
}
export interface Combat {
  list: Combatant[];
  turn: number;
  round: number;
  started: boolean;
  paused?: boolean;
  /** Newest first. Cleared when the fight ends. */
  log?: Change[];
}

export const CONDITIONS = ['Blinded', 'Charmed', 'Concentrating', 'Deafened', 'Exhaustion', 'Frightened', 'Grappled', 'Incapacitated', 'Invisible', 'Paralyzed', 'Petrified', 'Poisoned', 'Prone', 'Restrained', 'Stunned', 'Unconscious'];

const blank = (): Combat => ({ list: [], turn: 0, round: 1, started: false });
let n = 0;
const uid = () => `c${Date.now().toString(36)}${n++}`;

// Lair's own keys, then the names the Obsidian party notes use.
const prop = (p: Page, keys: string[]) => {
  for (const k of keys) {
    const v = p.props[k];
    if (v !== undefined && v !== null && v !== '') return Number(v);
  }
  return NaN;
};

class Initiative {
  combat = $state<Combat>(blank());
  private last:Combat=blank();
  private history=$state.raw<Combat[]>([]);
  get previous(){return this.history.at(-1)}
  private loadedFor: string | null = null;

  /** Read the saved fight for the open world (once per world). */
  sync() {
    const key = app.worldPath ?? 'browser';
    if (this.loadedFor === key) return;
    this.loadedFor = key;
    const saved = app.settings.initiative as Combat | undefined;
    this.combat = saved?.list ? $state.snapshot(saved) : blank();
    this.last=$state.snapshot(this.combat);
    this.history=[];
  }

  undo(){
    if(!this.previous)return;
    const active=this.combat.started;
    this.combat=$state.snapshot(this.previous);
    this.history=this.history.slice(0,-1);
    this.last=$state.snapshot(this.combat);
    app.setSetting('initiative',this.last);
    if(active||this.last.started)wayfarer.update(this.last.started?this.last:blank());
  }

  private save(record=true) {
    const snapshot = $state.snapshot(this.combat);
    const changes=record?changesBetween(this.last.list,snapshot.list,uid,snapshot.started?snapshot.round:undefined):[];
    if(changes.length)this.combat.log=snapshot.log=[...changes,...snapshot.log??[]].slice(0,60);
    this.history=[...this.history.slice(-29),this.last];
    this.last=snapshot;
    app.setSetting('initiative', snapshot);
    if (snapshot.started) wayfarer.update(snapshot);
  }

  /** Undo a single HP or condition change without rewinding turns. */
  reverse(id:string){
    const change=this.combat.log?.find(c=>c.id===id);
    const member=this.combat.list.find(c=>c.id===change?.member);
    if(!change||!member)return;
    reverseChange(member,change);
    this.combat.log=this.combat.log!.filter(c=>c.id!==id);
    this.save(false);
  }

  get current(): Combatant | undefined {
    return this.combat.started ? this.combat.list[this.combat.turn] : undefined;
  }

  private sort() {
    const cur = this.current?.id;
    this.combat.list.sort((a, b) => (b.init ?? -99) - (a.init ?? -99) || (a.order??Infinity)-(b.order??Infinity) || b.bonus - a.bonus || a.name.localeCompare(b.name));
    if (cur) this.combat.turn = Math.max(0, this.combat.list.findIndex((c) => c.id === cur));
  }

  reorder(from:string,to:string,after:boolean){
    const list=this.combat.list;
    const source=list.findIndex(x=>x.id===from);
    if(source<0||from===to||!list.some(x=>x.id===to))return;
    const current=this.current?.id;
    const [moving]=list.splice(source,1);
    const target=list.findIndex(x=>x.id===to);
    moving.init=list[target].init;
    list.splice(target+Number(after),0,moving);
    list.forEach((x,i)=>x.order=i);
    if(current)this.combat.turn=list.findIndex(x=>x.id===current);
    this.save();
  }

  pause(){
    if(!this.combat.started)return;
    this.combat.paused=true;
    this.save();
  }

  resume(){
    if(!this.combat.paused)return;
    this.combat.paused=false;
    this.save();
  }

  /** Everyone whose subtype is "Party member", with HP, AC and initiative from their page. */
  async addParty(save=true,memberIds?:string[],levels?:number[]) {
    const world=app.worldPath;
    const pages = app.pages.filter((p) => p.subtype === 'Party member' && (!memberIds||memberIds.includes(p.id)));
    const full = (await Promise.all(pages.map((p) => api.getPage(p.id)))).filter((p): p is Page => !!p);
    if(world!==app.worldPath)return;
    for (const p of full) {
      if (this.combat.list.some((c) => c.page === p.id)) continue;
      const player=this.addFromPage(p,'party',false);
      const planned=memberIds&&levels?.[memberIds.indexOf(p.id)];
      if(planned)player.level=planned;
    }
    this.sort();
    if(save)this.save();
  }

  addFromPage(p:Page,side:Side,save=true) {
      const max = prop(p, ['hp_max', 'max_hp', 'maxhp', 'hp']);
      const hp = prop(p, ['hp']);
      this.combat.list.push({
        id: uid(), name: p.title, side, init: null, bonus: prop(p, ['init', 'init_bonus', 'initiative']) || 0,
        max: max || 0, hp: Number.isFinite(hp) ? hp : max || 0, temp: 0, ac: prop(p, ['ac']) || 10, conditions: [], page: p.id, level:prop(p,['level'])||1, cr:String(p.props.cr??''),
      });
      const added=this.combat.list.at(-1)!;
      if(save){this.sort();this.save();}
      return added;
  }

  addCreature(e: Entry, count = 1, side: Side = 'foe',save=true) {
    count=Math.max(1,Math.min(20,Math.trunc(count)||1));
    const v = vitals(e);
    const used=new Set(this.combat.list.map(c=>c.name));
    let num=1;
    for (let i = 0; i < count; i++) {
      let name=e.name;
      if(count>1||used.has(name))do{name=e.name+' '+num++}while(used.has(name));
      used.add(name);
      this.combat.list.push({
        id: uid(), name, side, init: this.combat.started ? d(20) + v.init : null,
        bonus: v.init, hp: v.hp, max: v.hp, temp: 0, ac: v.ac, conditions: [], slug: e.slug, cr:v.cr, xp:xpOf(e),
      });
    }
    this.sort();
    if(save)this.save();
  }

  async addEncounter(foes:{entry:Entry;count:number}[],start=false,memberIds?:string[],levels?:number[]){
    const world=app.worldPath;
    if(start)await this.addParty(false,memberIds,levels);
    if(world!==app.worldPath)return;
    for(const {entry,count} of foes)this.addCreature(entry,count,'foe',false);
    if(start&&!this.combat.started)this.start();
    else this.save();
  }

  addCustom(name: string, side: Side = 'foe') {
    if (!name.trim()) return;
    this.combat.list.push({ id: uid(), name: name.trim(), side, init: null, bonus: 0, hp: 0, max: 0, temp: 0, ac: 10, conditions: [] });
    this.save();
  }

  /** Roll for everyone without a number. Party members keep what their players said. */
  rollMissing(includeParty = false,save=true) {
    for (const c of this.combat.list) if (c.init == null && (includeParty || c.side !== 'party')) c.init = d(20) + c.bonus;
    this.sort();
    if(save)this.save();
  }

  start() {
    if(!this.combat.list.length)return;
    if(this.combat.started)return this.resume();
    this.rollMissing(false,false);
    this.combat.started = true;
    this.combat.turn = 0;
    this.combat.round = 1;
    this.save();
  }

  next(dir: 1 | -1 = 1) {
    const len = this.combat.list.length;
    if (!len) return;
    if (!this.combat.started) return this.start();
    if (this.combat.paused) return this.resume();
    // Immediately stepping back restores effects that expired on the last advance.
    const prior=this.previous;
    if(dir===-1&&prior?.started&&prior.round*len+prior.turn===this.combat.round*len+this.combat.turn-1&&
       prior.list.length===len&&prior.list.every((x,i)=>x.id===this.combat.list[i].id))return this.undo();
    if(dir===1)this.tick('end');
    let t = this.combat.turn + dir;
    if (t >= len) {
      t = 0;
      this.combat.round++;
    } else if (t < 0) {
      t = len - 1;
      this.combat.round = Math.max(1, this.combat.round - 1);
    }
    this.combat.turn = t;
    if(dir===1)this.tick('start');
    this.save();
  }

  update(id: string, patch: Partial<Combatant>) {
    const c = this.combat.list.find((x) => x.id === id);
    if (!c) return;
    Object.assign(c, patch);
    if ('init' in patch){delete c.order;this.sort()}
    this.save();
  }

  /** Damage comes off temporary HP first. Negative heals. */
  hurt(id: string, amount: number) {
    const c = this.combat.list.find((x) => x.id === id);
    if (!c || !amount) return;
    if (amount > 0) {
      const fromTemp = Math.min(c.temp, amount);
      c.temp -= fromTemp;
      c.hp = Math.max(0, c.hp - (amount - fromTemp));
    } else c.hp = Math.min(c.max || Infinity, c.hp - amount);
    this.save();
  }

  private tick(edge:TurnEdge){
    const member=this.current;
    if(!member)return;
    const ended=tickConditions(member,edge);
    if(ended.length)app.notify(member.name+' · '+ended.join(', ')+' expired');
  }

  setCondition(id:string,cond:string,rounds:number,ends:TurnEdge){
    const member=this.combat.list.find(c=>c.id===id);
    if(!member||!CONDITIONS.includes(cond))return;
    if(!member.conditions.includes(cond))member.conditions.push(cond);
    if(rounds>0){
      member.timers??={};
      member.timers[cond]={rounds,ends};
    }else if(member.timers)delete member.timers[cond];
    this.save();
  }

  toggleCondition(id: string, cond: string) {
    const c = this.combat.list.find((x) => x.id === id);
    if (!c) return;
    if(c.timers)delete c.timers[cond];
    c.conditions = c.conditions.includes(cond) ? c.conditions.filter((x) => x !== cond) : [...c.conditions, cond];
    this.save();
  }

  remove(id: string) {
    const i = this.combat.list.findIndex((c) => c.id === id);
    if (i < 0) return;
    this.combat.list.splice(i, 1);
    if(!this.combat.list.length)return this.clear();
    if (i < this.combat.turn) this.combat.turn--;
    this.combat.turn = Math.min(this.combat.turn, Math.max(0, this.combat.list.length - 1));
    this.save();
  }

  /** Ending preserves the roster. New encounter removes opponents. */
  end(keepPartyOnly=false) {
    if (this.combat.started) wayfarer.update(blank());
    this.combat = { list: this.combat.list.filter((c) => !keepPartyOnly||c.side === 'party').map(({order,timers,...c}) => ({ ...c, init: null, conditions: [] })), turn: 0, round: 1, started: false };
    this.save(false);
  }

  clear() {
    if (this.combat.started) wayfarer.update(blank());
    this.combat = blank();
    this.save(false);
  }

  entry(c: Combatant) {
    return c.slug ? compendium.bySlug(c.slug) : undefined;
  }
}

export const initiative = new Initiative();

// Initiative tracker state, shared by the Home widget and (later) the VTT module.
// Saved in the world's `initiative` setting so a paused fight survives a restart.
import {changesBetween,reverseChange,type Change} from './combatLog';
import {applyAmount,type Amount} from './damage';
import {firstTurn,stepTurn} from './turns';
import {tickConditions,type TurnEdge,type Timers} from './conditionTimers';
import { wayfarer } from './wayfarer.svelte';
import { kindOf } from './matching';
import { followOwners, linkParty, mergeSummons, summonKey, type SummonLink } from './webParty';
import { api } from '../api';
import { app } from '../store.svelte';
import type { Page } from '../types';
import { d } from './dice';
import { compendium, xpOf, vitals, type Entry } from './compendium.svelte';

export type Side = 'party' | 'foe' | 'ally';
export type Reveal = 'name' | 'stats';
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
  /** What players see of this creature on Wayfarer. Nothing but its place in the order when unset. */
  reveal?: Reveal;
  /** Wayfarer character behind this party member. */
  character?: string;
  /** Set on a creature a player summoned on Wayfarer. */
  summon?: SummonLink;
}
export interface Combat {
  list: Combatant[];
  turn: number;
  round: number;
  started: boolean;
  paused?: boolean;
  /** Summons the DM took out of this fight. */
  removed?: string[];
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
  /** Where the initiative pop-up is open: a tracker's own id, 'app' for the main window, or '' for closed. */
  setup = $state('');
  /** Concentration saves owed since the turn began, by combatant. A reminder only, so not saved. */
  saves = $state<Record<string,number>>({});

  constructor() {
    wayfarer.listener = {
      party: () => this.absorb(),
      rolls: (values) => this.receive(values),
      active: () => this.combat.started,
    };
  }
  private last:Combat=blank();
  private history=$state.raw<Combat[]>([]);
  get previous(){return this.history.at(-1)}
  private loadedFor: string | null = null;

  /** Read the saved fight for the open world (once per world). */
  sync() {
    const key = app.worldPath ?? 'browser';
    if (this.loadedFor === key) return;
    this.loadedFor = key;
    this.setup = '';
    const saved = app.settings.initiative as Combat | undefined;
    this.combat = saved?.list ? $state.snapshot(saved) : blank();
    this.last=$state.snapshot(this.combat);
    this.saves={};
    this.history=[];
  }

  undo(){
    if(!this.previous)return;
    const active=this.combat.started;
    this.saves={};
    this.combat=$state.snapshot(this.previous);
    this.history=this.history.slice(0,-1);
    this.last=$state.snapshot(this.combat);
    app.setSetting('initiative',this.last);
    if(active||this.last.started)wayfarer.update(this.last.started?this.last:blank());
    // Players' news isn't a step in the history, so put it back.
    this.absorb();
    this.receive(wayfarer.rolls);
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

  /** Save news from players without adding a step to Undo. */
  private keep() {
    this.last=$state.snapshot(this.combat);
    app.setSetting('initiative', this.last);
    if (this.combat.started) wayfarer.update(this.last);
  }

  get remembered(){return (app.settings.wayfarerParty as Record<string,string>|undefined)??{}}

  /** Match the party to its website characters and update their summons. */
  private absorb() {
    const members=wayfarer.party,list=this.combat.list;
    if(!members.length||!list.length)return;
    const linked=linkParty(list,members,this.remembered);
    const merged=this.merge();
    if(linked||merged){this.sort();this.keep();}
  }

  private merge() {
    const current=this.current,at=this.combat.turn;
    const changed=mergeSummons(this.combat.list,wayfarer.party,{
      uid,conditions:CONDITIONS,removed:this.combat.removed??[],
      rolls:this.combat.started||wayfarer.requested,
    });
    // If the creature whose turn it was has gone, the next one is up.
    if(changed&&current&&!this.combat.list.some(c=>c.id===current.id))this.combat.turn=Math.min(at,this.combat.list.length-1);
    return changed;
  }

  /** Which note is which website character, chosen by the DM. Rows already in the fight follow. */
  async linkNotes(chosen:Record<string,string>){
    const links=Object.fromEntries(Object.entries(this.remembered).filter(([note,character])=>!(character in chosen)&&!Object.values(chosen).includes(note)));
    for(const [character,note] of Object.entries(chosen))if(note)links[note]=character;
    let changed=false;
    for(const row of this.combat.list){
      if(row.side!=='party')continue;
      const character=row.page?links[row.page]:undefined;
      if(row.character===character||!character&&!(row.character&&row.character in chosen))continue;
      if(character)row.character=character;else delete row.character;
      changed=true;
    }
    await app.setSetting('wayfarerParty',links);
    this.absorb();
    if(changed){this.sort();this.keep()}
  }

  /** Party members without a number who can be asked on the website. */
  get askable(){return this.combat.list.filter(c=>c.side==='party'&&c.init==null&&c.character)}

  /** Ask players for their initiative. Resolves false when there is nobody to ask. */
  async ask(){
    this.absorb();
    const characters=this.askable.map(c=>c.character!);
    if(!wayfarer.linked||!characters.length)return false;
    await wayfarer.ask(characters);
    this.absorb();
    return true;
  }

  private receive(values:Record<string,number>){
    let changed=false;
    for(const row of this.combat.list){
      const total=row.character?values[row.character]:undefined;
      if(row.side!=='party'||total===undefined||row.init!=null)continue;
      row.init=total;
      delete row.order;
      changed=true;
      if(this.combat.started)app.notify(row.name+' rolled '+total+'.');
    }
    if(changed){this.sort();this.keep();}
    const party=this.combat.list.filter(c=>c.side==='party');
    const totals=this.totals();
    const answered=wayfarer.asked.every(id=>!party.some(c=>c.character===id)||totals[id]!==undefined);
    return {done:this.combat.started&&answered,totals};
  }

  private totals(){return Object.fromEntries(this.combat.list.filter(c=>c.side==='party'&&c.character&&c.init!=null).map(c=>[c.character!,c.init!]))}

  /** Stop waiting. Totals already sent are kept. */
  stopAsking(){
    const totals=this.totals();
    if(this.combat.started||Object.keys(wayfarer.rolls).length)void wayfarer.settle(totals);
    else wayfarer.close();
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
    this.combat.list=followOwners(this.combat.list);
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
    if(moving.summon)delete moving.summon.follows,delete moving.summon.auto;
    list.splice(target+Number(after),0,moving);
    list.forEach((x,i)=>x.order=i);
    this.combat.list=followOwners(list);
    if(current)this.combat.turn=this.combat.list.findIndex(x=>x.id===current);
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
    if(wayfarer.party.length){linkParty(this.combat.list,wayfarer.party,this.remembered);this.merge();}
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
    this.save();
    if(start&&!this.combat.started)await this.begin();
  }

  addCustom(name: string, side: Side = 'foe') {
    if (!name.trim()) return;
    this.combat.list.push({ id: uid(), name: name.trim(), side, init: null, bonus: 0, hp: 0, max: 0, temp: 0, ac: 10, conditions: [] });
    this.save();
  }

  /** Roll for everyone without a number. Party members keep what their players said. */
  rollMissing(includeParty = false,save=true,together=false) {
    const shared=new Map<string,number>();
    if(together)for(const c of this.combat.list)if(c.init!=null)shared.set(kindOf(c),c.init-c.bonus);
    for (const c of this.combat.list) if (c.init == null && (includeParty || c.side !== 'party')) {
      const kind=kindOf(c);
      if(!together||!shared.has(kind))shared.set(kind,d(20));
      this.rollRow(c,shared.get(kind));
    }
    this.sort();
    if(save)this.save();
  }

  /** A summon keeps a note that this number was ours, so its player's roll still counts. */
  private rollRow(c:Combatant,die=d(20)){
    if(c.summon?.follows)return;
    c.init=die+c.bonus;
    delete c.order;
    if(c.summon)c.summon.auto=true;
  }

  /** One roll for a combatant, or for several that share a number. Returns the die. */
  rollFor(ids:string[]){
    const die=d(20);
    for(const c of this.combat.list)if(ids.includes(c.id)){
      this.rollRow(c,die);
      if(c.summon)delete c.summon.auto;
    }
    this.sort();
    this.save();
    return die;
  }

  /** The same total for several, as one step in Undo. */
  setInit(ids:string[],init:number|null){
    for(const c of this.combat.list)if(ids.includes(c.id)){
      c.init=init;
      delete c.order;
      if(c.summon){delete c.summon.follows;delete c.summon.auto;}
    }
    this.sort();
    this.save();
  }

  /** Choose what players see of these creatures. */
  show(ids:string[],reveal?:Reveal){
    for(const c of this.combat.list)if(ids.includes(c.id)&&c.side!=='party'&&!c.summon){
      if(reveal)c.reveal=reveal;else delete c.reveal;
    }
    this.save();
  }

  /** Roll again for one combatant, whoever they are. */
  roll(id:string){
    const c=this.combat.list.find(x=>x.id===id);
    if(!c||c.summon?.follows)return;
    const die=d(20);
    this.rollRow(c,die);
    if(c.summon)delete c.summon.auto;
    this.sort();
    this.save();
    app.notify(`${c.name} rolled ${c.init} (${die} ${c.bonus<0?'−':'+'} ${Math.abs(c.bonus)}).`);
  }

  /** New numbers for every foe and DM-run ally. Identical creatures can share one roll. */
  rollCreatures(together=false){
    const shared=new Map<string,number>();
    for(const c of this.combat.list){
      if(c.side==='party'||c.summon)continue;
      const kind=c.slug??c.id;
      if(!shared.has(kind)||!together)shared.set(kind,d(20));
      this.rollRow(c,shared.get(kind));
    }
    this.sort();
    this.save();
  }

  /** Start Combat: open the pop-up for any missing totals, or go straight in when there are none. */
  async begin(where='app'){
    if(this.combat.started)return this.resume();
    const world=app.worldPath;
    if(!this.combat.list.some(c=>c.side==='party'))await this.addParty();
    if(world!==app.worldPath||this.combat.started||!this.combat.list.length)return;
    if(this.combat.list.every(c=>c.init!=null||c.summon?.follows))this.start();
    else this.setup=where;
  }

  start(together=false) {
    if(!this.combat.list.length)return;
    if(this.combat.started)return this.resume();
    this.setup='';
    this.rollMissing(false,false,together);
    this.combat.started = true;
    this.combat.turn = firstTurn(this.combat.list,app.prefs.skipFallen);
    this.combat.round = 1;
    this.save();
  }

  next(dir: 1 | -1 = 1) {
    const len = this.combat.list.length;
    if (!len) return;
    if (!this.combat.started) return void this.begin();
    if (this.combat.paused) return this.resume();
    // Immediately stepping back restores effects that expired on the last advance.
    const prior=this.previous;
    const skip=app.prefs.skipFallen;
    if(dir===-1&&prior?.started&&prior.list.length===len&&prior.list.every((x,i)=>x.id===this.combat.list[i].id)){
      const led=stepTurn(prior.list,prior.turn,prior.round,1,skip);
      const moved=prior.turn!==this.combat.turn||prior.round!==this.combat.round;
      if(moved&&led.turn===this.combat.turn&&led.round===this.combat.round)return this.undo();
    }
    if(dir===1)this.tick('end');
    this.saves={};
    Object.assign(this.combat,stepTurn(this.combat.list,this.combat.turn,this.combat.round,dir,skip));
    if(dir===1)this.tick('start');
    this.save();
  }

  update(id: string, patch: Partial<Combatant>) {
    const c = this.combat.list.find((x) => x.id === id);
    if (!c) return;
    Object.assign(c, patch);
    if ('init' in patch){
      delete c.order;
      // A number typed for a summon is the DM's choice from here on.
      if(c.summon){delete c.summon.follows;delete c.summon.auto;}
      this.sort();
    }
    this.save();
  }

  /** Damage comes off temporary HP first. Negative heals. */
  hurt(id: string, amount: number) {
    if(amount)this.affect([id],{kind:amount>0?'damage':'heal',value:Math.abs(amount)});
  }

  /** The same damage, healing or temporary HP for several at once, as a single step in Undo. */
  affect(ids:string[],amount:Amount,halved:string[]=[]){
    const owed:string[]=[],lost:string[]=[];
    let found=false;
    for(const c of this.combat.list){
      if(!ids.includes(c.id))continue;
      found=true;
      const holding=c.conditions.includes('Concentrating');
      const dc=applyAmount(c,{...amount,value:halved.includes(c.id)?Math.floor(amount.value/2):amount.value});
      if(dc){this.saves[c.id]=Math.max(dc,this.saves[c.id]??0);owed.push(c.name+' DC '+dc)}
      else if(holding&&!c.conditions.includes('Concentrating')){delete this.saves[c.id];lost.push(c.name)}
    }
    if(!found)return;
    this.save();
    const news=[owed.length&&'Concentration save: '+owed.join(', ')+'.',lost.length&&lost.join(', ')+' lost concentration.'].filter(Boolean);
    if(news.length)app.notify(news.join(' '));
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
    if(cond==='Concentrating')delete this.saves[id];
    c.conditions = c.conditions.includes(cond) ? c.conditions.filter((x) => x !== cond) : [...c.conditions, cond];
    this.save();
  }

  remove(id: string) {
    const i = this.combat.list.findIndex((c) => c.id === id);
    if (i < 0) return;
    const gone=this.combat.list[i];
    const current=this.current?.id;
    if(gone.summon)this.combat.removed=[...this.combat.removed??[],summonKey(gone.summon)];
    // A player's summons leave with them.
    const leaving=(c:Combatant)=>c.id===id||gone.side==='party'&&!!gone.character&&c.summon?.owner===gone.character;
    const before=this.combat.list.slice(0,this.combat.turn).filter(leaving).length;
    this.combat.list=this.combat.list.filter(c=>!leaving(c));
    if(!this.combat.list.length)return this.clear();
    const at=this.combat.list.findIndex(c=>c.id===current);
    this.combat.turn=at>=0?at:Math.min(this.combat.turn-before,this.combat.list.length-1);
    this.save();
  }

  /** Ending preserves the roster. New encounter removes opponents. */
  end(keepPartyOnly=false) {
    if (this.combat.started) wayfarer.update(blank());
    this.setup='';
    this.saves={};
    wayfarer.close();
    this.combat = { list: this.combat.list.filter((c) => !keepPartyOnly||c.side === 'party').map(({order,timers,summon,...c}) => ({ ...c, init: null, conditions: [], ...(summon&&{summon:{owner:summon.owner,key:summon.key,...(summon.follows&&{follows:true})}}) })), turn: 0, round: 1, started: false };
    this.save(false);
  }

  clear() {
    if (this.combat.started) wayfarer.update(blank());
    this.setup='';
    this.saves={};
    wayfarer.close();
    this.combat = blank();
    this.save(false);
  }

  entry(c: Combatant) {
    return c.slug ? compendium.bySlug(c.slug) : undefined;
  }
}

export const initiative = new Initiative();

// Initiative tracker state, shared by the Home widget and (later) the VTT module.
// Saved in the world's `initiative` setting so a paused fight survives a restart.
import {readFights,resumeFights,type Fights,belongsTo,fightName,renumberCombats,joinFights,moveRow,shownToPlayers,takeOut} from './fights.ts';
import {changesBetween,reverseChange,type Change} from './combatLog';
import {applyAmount,type Amount} from './damage';
import {firstTurn,stepTurn} from './turns';
import {CONDITION_HELP} from './damage';
import {readOwn,renameOn,withOwn,type OwnCondition} from './ownConditions';
import {tickConditions,type TurnEdge,type Timers} from './conditionTimers';
import { wayfarer } from './wayfarer.svelte';
import { kindOf } from './matching';
import { currentIds, followOwners, followSheets, linkParty, linkedPortrait, matchNotes, mergeSummons, playerId, playerList, sheetRow, summonKey, type Player, type SummonLink } from './webParty';
import { beforeClosing } from '../unsaved';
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
  /** What was last received from their Wayfarer sheet, and whose sheet it was. */
  sheet?: { of: string; level?: number; ac?: number; hp?: number; hpMax?: number; temp?: number; initiative?: number; conditions?: string[]; exhaustion?: number };
  /** Came in from Wayfarer by itself, so an encounter's own party can leave it out. */
  arrived?: boolean;
  /** Set on a creature a player summoned on Wayfarer. */
  summon?: SummonLink;
}
export interface Combat {
  /** Set once there is more than one fight, to tell them apart. */
  id?: string;
  name?: string;
  customName?: boolean;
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
interface FightSave extends Fights { name:string; id:string; date:number }

export const CONDITIONS = ['Blinded', 'Charmed', 'Concentrating', 'Deafened', 'Exhaustion', 'Frightened', 'Grappled', 'Incapacitated', 'Invisible', 'Paralyzed', 'Petrified', 'Poisoned', 'Prone', 'Restrained', 'Stunned', 'Unconscious'];

const blank = (): Combat => ({ list: [], turn: 0, round: 1, started: false });
let n = 0;
const uid = () => `c${Date.now().toString(36)}${n++}`;
// Sorts in the order the fights began.
const fightId = () => `f${Date.now().toString(36)}${String(n++).padStart(5, '0')}`;

// Lair's own keys, then the names the Obsidian party notes use.
const prop = (p: Page, keys: string[]) => {
  for (const k of keys) {
    const v = p.props[k];
    if (v !== undefined && v !== null && v !== '') return Number(v);
  }
  return NaN;
};

class Initiative {
  /** The fight on screen. Everything here works on this one unless it says otherwise. */
  combat = $state<Combat>(blank());
  /** Fights going on elsewhere, such as when the party splits (saved together with the active fight). */
  others = $state<Combat[]>([]);
  /** Where the initiative pop-up is open: a tracker's own id, 'app' for the main window, or '' for closed. */
  setup = $state('');
  /** Concentration saves owed since the turn began, by combatant. A reminder only, so not saved. */
  saves = $state<Record<string,number>>({});

  constructor() {
    beforeClosing(() => Promise.all([this.writes, this.saving]));
    wayfarer.listener = {
      party: () => this.absorb(),
      portraits: () => this.syncPortraits(),
      rolls: (values) => this.receive(values),
      active: () => this.running,
      current: () => {
        // It may reconnect before anything has read this world's fights.
        this.sync();
        return $state.snapshot(shownToPlayers(this.combat,this.others) ?? this.combat) as Combat;
      },
      remember: (campaign) => app.setSetting('wayfarerCampaign', campaign),
    };
  }
  /** The DM took every player out, so starting doesn't bring the party back. */
  private foesOnly=false;
  private last:Fights={combat:blank(),others:[]};
  private history=$state.raw<Fights[]>([]);
  get previous(){return this.history.at(-1)}

  /** Every fight, in the order they began. */
  get fights():Combat[]{return [...this.others,this.combat].sort((a,b)=>(a.id??'').localeCompare(b.id??''))}
  /** Any fight is under way, on screen or not. */
  get running(){return this.combat.started||this.others.some(f=>f.started)}
  /** Everyone in every fight. */
  private get everyone(){return [this.combat,...this.others].flatMap(f=>f.list)}
  find(id?:string){return id?this.everyone.find(c=>c.id===id):undefined}
  isCurrent(id:string){return [this.combat,...this.others].some(f=>f.started&&f.list[f.turn]?.id===id)}
  /** The other fight this player is in. */
  elsewhere(p:Player){return this.others.find(f=>f.list.some(c=>this.isRow(c,p)))}

  private snap():Fights{return {combat:$state.snapshot(this.combat),others:$state.snapshot(this.others)}}
  private writes = Promise.resolve();
  private saving = Promise.resolve();
  private store(){
    // Write a split party atomically, in turn order, including the selected fight.
    const snapshot = {...this.last.combat, otherFights:this.last.others};
    this.writes = this.writes.then(() => app.setSetting('initiative',snapshot))
      .catch(() => app.notify('Could not save the latest initiative changes.', 'error'));
  }

  get savedFights():FightSave[]{
    const entries = app.settings.savedFightsV1;
    return Array.isArray(entries) ? entries.filter(s => s?.combat?.list && Array.isArray(s.others)) : [];
  }

  private changeSaves(change:(entries:FightSave[])=>FightSave[], message:string){
    this.saving = this.saving.then(async () => {
      const previous = this.savedFights;
      try {
        await app.setSetting('savedFightsV1',change(previous));
        app.notify(message);
      } catch {
        app.settings.savedFightsV1 = previous;
        app.notify('Could not update saved fights. Check the campaign folder.', 'error');
      }
    });
    return this.saving;
  }

  checkpoint(name:string){
    const entry = {...this.snap(),name,id:uid(),date:Date.now()};
    return this.changeSaves(entries => [entry,...entries], 'Saved “'+name+'”.');
  }

  deleteCheckpoint(id:string){
    return this.changeSaves(entries => entries.filter(s=>s.id!==id), 'Saved fight removed.');
  }

  restore(id:string){
    const entry = this.savedFights.find(s=>s.id===id);
    if(!entry || this.setup)return;
    const active = this.running;
    wayfarer.close();
    const restored = resumeFights($state.snapshot(entry));
    this.combat = restored.combat;
    this.others = restored.others;
    renumberCombats(this.fights);
    this.foesOnly=!this.combat.list.some(c=>c.side==='party');
    this.saves={};
    this.save(false);
    if(active&&!this.running)this.publish(true);
  }
  /** Players see one order on Wayfarer. */
  private publish(ended=false){
    const shown=shownToPlayers(this.combat,this.others);
    if(shown)wayfarer.update($state.snapshot(shown));
    else if(ended)wayfarer.update(blank());
  }

  private named(f:Combat,wanted=''){
    f.id??=fightId();
    if(wanted.trim())f.customName=true;
    f.name??=fightName([this.combat,...this.others].map(o=>o.name),wanted);
  }

  /** Put this fight aside and begin an empty one beside it. */
  private open(name=''){
    this.named(this.combat);
    this.others.push(this.combat);
    const fight=blank();
    this.named(fight,name);
    this.combat=fight;
    this.setup='';
    this.foesOnly=false;
  }
  /** A second fight with nobody in it. */
  add(){
    this.open();
    // Nobody walks in by themselves: the DM says who is where.
    this.foesOnly=true;
    this.save();
  }
  /** Show another fight. Each keeps its own round and turn. */
  view(id:string){
    const next=this.others.find(f=>f.id===id);
    if(!next||this.setup)return;
    this.named(this.combat);
    this.others=[...this.others.filter(f=>f!==next),this.combat];
    this.combat=next;
    this.foesOnly=!next.list.some(c=>c.side==='party');
    this.keep();
  }
  rename(id:string|undefined,name:string){
    const fight=[this.combat,...this.others].find(f=>f.id===id);
    if(!fight||!name.trim())return;
    fight.id??=fightId();
    fight.name=name.trim();
    fight.customName=true;
    renumberCombats(this.fights);
    this.keep();
  }
  /** Close a fight for good. Its players are free to join another. */
  closeFight(id:string){
    if(!this.others.length)return;
    if(this.combat.id===id){
      const next=this.others.find(f=>f.started)??this.others[0];
      this.stopRolls(this.combat);
      this.others=this.others.filter(f=>f!==next);
      this.combat=next;
      this.setup='';
    }else{
      const gone=this.others.find(f=>f.id===id);
      if(!gone)return;
      this.stopRolls(gone);
      this.others=this.others.filter(f=>f!==gone);
    }
    renumberCombats(this.fights);
    this.foesOnly=!this.combat.list.some(c=>c.side==='party');
    this.save(false);
    this.publish(true);
  }
  /** Two fights run into each other: everyone in the other joins the one on screen. */
  joinIn(id:string){
    const other=this.others.find(f=>f.id===id);
    if(!other)return;
    this.others=this.others.filter(f=>f!==other);
    joinFights(this.combat,other);
    renumberCombats(this.fights);
    this.sort();
    this.save(false);
    this.publish(true);
  }
  /** Send someone and their summons to another fight, hurt as they are. */
  send(id:string,fight:string){
    const to=this.others.find(f=>f.id===fight);
    if(!to||!moveRow(this.combat,to,id))return;
    this.sort(to);
    if(!this.combat.list.some(c=>c.side==='party'))this.foesOnly=true;
    this.save(false);
  }
  /** Stop asking for rolls when they were for this fight. */
  private stopRolls(fight:Combat){
    if(!this.others.length||fight.list.some(c=>c.character&&wayfarer.asked.includes(c.character)))wayfarer.close();
  }
  private forget(ids:Set<string>){this.saves=Object.fromEntries(Object.entries(this.saves).filter(([id])=>!ids.has(id)))}
  private get here(){return new Set(this.combat.list.map(c=>c.id))}
  private loadedFor: string | null = null;

  /** Conditions the DM added to this campaign. */
  get own(){return readOwn(app.settings.ownConditions)}
  /** Every condition there is to choose, the rules' own first. */
  get conditions(){return [...CONDITIONS,...this.own.map(c=>c.name)]}
  /** The rules' conditions the DM left out of the lists. */
  get hidden(){const h=app.settings.hiddenConditions;return Array.isArray(h)?h.filter((k):k is string=>typeof k==='string'):[]}
  hideCondition(name:string,hide:boolean){return app.setSetting('hiddenConditions',hide?[...this.hidden,name]:this.hidden.filter(k=>k!==name))}
  /** What to list for a creature. One it already has always shows, so it can be taken off. */
  choices(has:string[]=[]){return this.conditions.filter(k=>!this.hidden.includes(k)||has.includes(k))}
  conditionHelp(name:string){return CONDITION_HELP[name]??this.own.find(c=>c.name===name)?.text??''}
  /** Add a condition, or change the one called `was`. Creatures that have it follow. */
  async saveOwn(next:OwnCondition,was=''){
    const list=withOwn(this.own,next,was),name=next.name.trim();
    await app.setSetting('ownConditions',list);
    if(was&&was!==name)this.carry(was,name);
  }
  async removeOwn(name:string){
    await app.setSetting('ownConditions',this.own.filter(c=>c.name!==name));
    this.carry(name);
  }
  private carry(was:string,name?:string){
    // Every row, so no short-circuit.
    if(this.everyone.filter(c=>renameOn(c,was,name)).length)this.save();
  }

  /** Read the saved fight for the open world (once per world). */
  sync() {
    const key = app.worldPath ?? 'browser';
    if (this.loadedFor === key) return;
    this.loadedFor = key;
    this.foesOnly=false;
    this.setup = '';
    const saved = app.settings.initiative as (Combat & {otherFights?:Combat[]}) | undefined;
    const current = readFights(saved?.list ? saved : blank(),app.settings.otherFights as Combat[]|undefined);
    this.combat = $state.snapshot(current.combat);
    this.others = $state.snapshot(current.others);
    if(this.others.length)this.named(this.combat);
    renumberCombats(this.fights);
    this.last=this.snap();
    this.saves={};
    this.history=[];
  }

  undo(){
    if(!this.previous)return;
    const active=this.running;
    this.saves={};
    const {combat,others}=$state.snapshot(this.previous) as Fights;
    this.combat=combat;
    this.others=others;
    this.history=this.history.slice(0,-1);
    this.last=this.snap();
    this.store();
    this.publish(active);
    // Undoing Sit out brings the player back for good.
    const back=this.players.filter(p=>this.sitsOut(p.id)&&this.rowOf(p)).map(p=>p.id);
    if(back.length)void app.setSetting('playersSittingOut',this.out.filter(id=>!back.includes(id)));
    // Players' news isn't a step in the history, so put it back.
    this.absorb();
    this.receive(wayfarer.rolls);
  }

  private save(record=true) {
    const now=this.snap(),snapshot=now.combat;
    const changes=record?changesBetween(this.last.combat.list,snapshot.list,uid,snapshot.started?snapshot.round:undefined):[];
    if(changes.length)this.combat.log=snapshot.log=[...changes,...snapshot.log??[]].slice(0,60);
    this.history=[...this.history.slice(-29),this.last];
    this.last=now;
    this.store();
    this.publish();
  }

  /** Save news from players without adding a step to Undo. */
  private keep() {
    this.last=this.snap();
    this.store();
    this.publish();
  }

  get remembered(){return (app.settings.wayfarerParty as Record<string,string>|undefined)??{}}

  /** Characters the DM chose to keep without a note. */
  get noNote(){return (app.settings.wayfarerNoNote as string[]|undefined)??[]}

  private get partyNotes(){return app.pages.filter(p=>p.subtype==='Party member')}

  /** Everyone who can join a fight as a player: party notes, then Wayfarer characters without one. */
  get players(){return playerList(wayfarer.party,this.partyNotes,this.remembered,this.noNote)}

  /** Players sitting out until the DM brings them back, such as someone who has stopped coming. */
  private get out(){return this.currentIds((app.settings.playersSittingOut as string[]|undefined)??[])}
  sitsOut(id:string){return this.out.includes(id)}
  /** Players free to join: not sitting out, and not busy in another fight. */
  get ready(){const out=this.out;return this.players.filter(p=>!out.includes(p.id)&&!this.elsewhere(p))}

  /** Sit a player out of every fight, or bring them back. */
  async sitOut(p:Player,on=true){
    const row=on&&this.rowOf(p),away=on&&this.elsewhere(p);
    if(row)this.remove(row.id);
    else if(away){
      const theirs=away.list.find(c=>this.isRow(c,p))!;
      takeOut(away,belongsTo(theirs));
      if(theirs.character)wayfarer.leftOut.add(theirs.character);
      this.save(false);
    }
    await app.setSetting('playersSittingOut',[...this.out.filter(id=>id!==p.id),...on?[p.id]:[]]);
    if(!on&&!this.combat.started)await this.addParty(true,[p.id]);
  }

  /** Characters the DM hasn't been asked about yet. */
  get unanswered(){
    const found=matchNotes(wayfarer.party,this.partyNotes,this.remembered,this.noNote);
    return wayfarer.party.map(m=>m.characterId).filter(id=>!found[id].linked&&!wayfarer.later.includes(id));
  }
  askLater(){
    const ids=this.unanswered;
    if(!ids.length)return;
    wayfarer.later=[...wayfarer.later,...ids];
    // Remembered, because it reconnects by itself every time Gamemaster opens.
    void app.setSetting('wayfarerLater',wayfarer.later).catch(()=>{});
  }

  /** Each player's level, from their Wayfarer sheet or their note. */
  async levels(people:Player[]){
    const pages=await Promise.all(people.map(p=>this.sheetLevel(p)?null:api.getPage(p.id)));
    return people.map((p,i)=>this.sheetLevel(p)??Math.min(20,Math.max(1,Math.trunc(Number(pages[i]?.props.level))||1)));
  }
  /** The level on a player's Wayfarer sheet, which stays up to date by itself. */
  sheetLevel(p:Player){
    const level=Math.trunc(Number(p.character&&wayfarer.party.find(m=>m.characterId===p.character)?.sheet?.level));
    return level>=1?Math.min(20,level):undefined;
  }
  currentIds(ids:string[]){return currentIds(ids,this.remembered)}

  /** This player's row, if they are in the fight. */
  rowOf(p:Player){return this.combat.list.find(c=>this.isRow(c,p))}
  private isRow(c:Combatant,p:Player){return c.side==='party'&&(playerId(c)===p.id||!!p.character&&c.character===p.character)}

  /** Match the party to its website characters, bring in anyone new and update their summons. */
  private absorb() {
    const members=wayfarer.party;
    if(!members.length)return;
    // Before anything is saved, so a stored fight is never written over.
    this.sync();
    const linked=linkParty(this.everyone,members,this.remembered,this.noNote);
    const merged=[this.combat,...this.others].filter(f=>this.merge(f));
    for(const f of merged)this.sort(f);
    if(linked||merged.length){this.sort();this.keep();}
    void this.arrive().catch(()=>app.notify('Could not add every Wayfarer player to Initiative.','error'));
  }

  /** Wayfarer players wait in Initiative by themselves. A fight already under way is left alone, and with several the DM says who is where. */
  private async arrive(){
    const world=app.worldPath;
    const coming=()=>this.combat.started||this.others.length?[]:this.ready.filter(p=>p.character&&!wayfarer.leftOut.has(p.character)&&this.rowOf(p)?.character!==p.character);
    const people=coming();
    if(!people.length)return;
    const pages=new Map((await Promise.all(people.filter(p=>!p.member).map(p=>api.getPage(p.id)))).filter((p):p is Page=>!!p).map(p=>[p.id,p]));
    if(world!==app.worldPath)return;
    let changed=false;
    for(const p of coming()){
      if(!p.member&&!pages.has(p.id))continue;
      const here=this.rowOf(p),row=this.seat(p,pages.get(p.id));
      if(!here)row.arrived=true;
      changed=true;
    }
    if(!changed)return;
    this.merge();
    this.sort();
    this.keep();
  }

  /** Put a player in the fight, or bring the row they already have up to date. */
  private seat(p:Player,page?:Page){
    let row=this.rowOf(p);
    if(!row){
      if(page)row=this.addFromPage(page,'party',false);
      else{
        this.combat.list.push({id:uid(),...sheetRow(p.member!)});
        row=this.combat.list.at(-1)!;
      }
    }else if(page&&!row.page)this.giveNote(row,page);
    if(p.character)row.character=p.character;
    if(!row.sheet)followSheets([row],wayfarer.party,true,this.conditions);
    return row;
  }

  /** A row that came from a sheet takes on its note. Its place and any damage taken stay. */
  private giveNote(row:Combatant,page:Page){
    const {id,init,conditions,temp,hp,...fields}=this.fromPage(page,'party');
    // The sheet's numbers are newer than the note's.
    if(row.sheet)Object.assign(row,{name:page.title,page:page.id});
    else Object.assign(row,fields,this.combat.started?{}:{hp});
  }

  /** Take rows out without ending anyone's turn. */
  private drop(leaving:(c:Combatant)=>boolean){takeOut(this.combat,leaving)}

  private merge(fight=this.combat) {
    const at=fight.turn,current=fight.started?fight.list[at]:undefined;
    const sheets=followSheets(fight.list,wayfarer.party,!fight.started,this.conditions);
    const changed=mergeSummons(fight.list,wayfarer.party,{
      uid,conditions:this.conditions,removed:fight.removed??[],
      rolls:fight.started||wayfarer.requested,
    })||sheets;
    // If the creature whose turn it was has gone, the next one is up.
    if(changed&&current&&!fight.list.some(c=>c.id===current.id))fight.turn=Math.min(at,fight.list.length-1);
    return changed;
  }

  private fetching = new Set<string>();
  private syncPortraits(){
    const world=app.worldPath, campaign=wayfarer.linked;
    if(!world||!campaign)return;
    const failed=wayfarer.portraitFailures.filter(id=>{
      const p=app.pageById.get(id);
      return p&&linkedPortrait(p,wayfarer.party,this.remembered);
    });
    if(failed.length!==wayfarer.portraitFailures.length)wayfarer.portraitFailures=failed;
    for(const note of this.partyNotes){
      const source=linkedPortrait(note,wayfarer.party,this.remembered);
      if(!source||this.fetching.has(note.id))continue;
      const cropFor=(id:string)=>wayfarer.party.find(m=>m.characterId===this.remembered[id])?.portraitCrop;
      const crop=cropFor(note.id);
      const current=(p:Page|typeof note)=>world===app.worldPath && campaign===wayfarer.linked
        && linkedPortrait(p,wayfarer.party,this.remembered)===source
        && JSON.stringify(cropFor(note.id))===JSON.stringify(crop);
      this.fetching.add(note.id);
      void wayfarer.picture(source,world,crop).then(async path=>{
        const latest=app.pageById.get(note.id);
        if(!latest||!current(latest))return;
        if(wayfarer.portraitFailures.includes(note.id))wayfarer.portraitFailures=wayfarer.portraitFailures.filter(id=>id!==note.id);
        if(latest.banner===path)return;
        await app.editNote(note.id,p=>{
          if(!current(p)||p.banner===path)return false;
          p.banner=path;
        });
      }).catch(()=>{
        if(current(note)&&!wayfarer.portraitFailures.includes(note.id))wayfarer.portraitFailures=[...wayfarer.portraitFailures,note.id];
      }).finally(()=>this.fetching.delete(note.id));
    }
  }

  /** Which note is which website character, chosen by the DM. An empty note means none. Rows already in the fight follow. */
  async linkNotes(chosen:Record<string,string>){
    const links=Object.fromEntries(Object.entries(this.remembered).filter(([note,character])=>!(character in chosen)&&!Object.values(chosen).includes(note)));
    for(const [character,note] of Object.entries(chosen))if(note)links[note]=character;
    const noNote=[...this.noNote.filter(id=>!(id in chosen)),...Object.keys(chosen).filter(id=>!chosen[id])];
    const world=app.worldPath;
    this.sync();
    let changed=false;
    const unseated=new Set<string>();
    for(const row of this.everyone){
      if(row.side!=='party'||!row.page)continue;
      const character=links[row.page];
      if(row.character===character||!character&&!(row.character&&row.character in chosen))continue;
      if(character)row.character=character;
      else{
        delete row.character;
        // Only here because its name looked like the player's.
        if(row.arrived&&!this.combat.started&&this.combat.list.includes(row))unseated.add(row.id);
      }
      changed=true;
    }
    if(unseated.size)this.drop(c=>unseated.has(c.id));
    await app.setSetting('wayfarerParty',links);
    if(world!==app.worldPath)return;
    await app.setSetting('wayfarerNoNote',noNote);
    if(world!==app.worldPath)return;
    this.syncPortraits();
    for(const [character,note] of Object.entries(chosen)){
      const guest=()=>this.everyone.find(c=>c.side==='party'&&!c.page&&c.character===character);
      if(!note||!guest())continue;
      const page=await api.getPage(note);
      if(world!==app.worldPath)return;
      const row=guest();
      if(!page||!row)continue;
      const twin=this.everyone.find(c=>c.side==='party'&&c.page===note);
      if(twin){
        twin.init??=row.init;
        for(const f of [this.combat,...this.others])takeOut(f,c=>c.id===row.id);
      }else this.giveNote(row,page);
      changed=true;
    }
    this.absorb();
    if(changed){this.sort();this.keep()}
  }

  /** Party members without a number who can be asked on the website. */
  get askable(){return this.combat.list.filter(c=>c.side==='party'&&c.init==null&&c.character)}

  /** Ask players for their initiative. Resolves false when there is nobody to ask. */
  async ask(){
    this.absorb();
    // Opening setup must not replace an outstanding request and lose submitted rolls.
    if(!this.askable.length||this.askable.every(c=>wayfarer.asked.includes(c.character!)))return false;
    // One request at a time, so it also carries anyone still rolling for another fight.
    const characters=[...this.askable,...this.others.flatMap(f=>f.list.filter(c=>c.init==null&&!!c.character&&wayfarer.waiting.includes(c.character)&&c.side==='party'))].map(c=>c.character!);
    if(!wayfarer.linked||!characters.length)return false;
    await wayfarer.ask(characters);
    this.absorb();
    return true;
  }

  private receive(values:Record<string,number>){
    // The DM may have turned to another fight since asking, so look in all of them.
    const changed=new Set<Combat>();
    for(const fight of [this.combat,...this.others])for(const row of fight.list){
      const total=row.character?values[row.character]:undefined;
      if(row.side!=='party'||total===undefined||row.init!=null||!Number.isSafeInteger(total))continue;
      row.init=total;
      delete row.order;
      changed.add(fight);
      if(fight.started)app.notify(row.name+' rolled '+total+'.');
    }
    for(const fight of changed)this.sort(fight);
    if(changed.size)this.keep();
    const totals=this.totals();
    const asked=[this.combat,...this.others].filter(f=>f.list.some(c=>c.side==='party'&&c.character&&wayfarer.asked.includes(c.character)));
    const party=asked.flatMap(f=>f.list.filter(c=>c.side==='party'));
    const answered=wayfarer.asked.every(id=>!party.some(c=>c.character===id)||totals[id]!==undefined);
    return {done:(asked.length?asked:[this.combat]).every(f=>f.started)&&answered,totals};
  }

  private totals(){return Object.fromEntries(this.everyone.filter(c=>c.side==='party'&&c.character&&c.init!=null).map(c=>[c.character!,c.init!]))}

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

  private sort(fight=this.combat) {
    const cur = fight.started?fight.list[fight.turn]?.id:undefined;
    fight.list.sort((a, b) => (b.init ?? -99) - (a.init ?? -99) || (a.order??Infinity)-(b.order??Infinity) || b.bonus - a.bonus || a.name.localeCompare(b.name));
    fight.list=followOwners(fight.list);
    if (cur) fight.turn = Math.max(0, fight.list.findIndex((c) => c.id === cur));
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

  /** Every player who isn't sitting out, with HP, AC and initiative from their Wayfarer sheet, or from their note. */
  async addParty(save=true,memberIds?:string[],levels?:number[]) {
    const world=app.worldPath;
    // Naming a player by hand brings them back.
    const byHand=save&&!!memberIds;
    const people=(byHand?this.players:memberIds?this.players.filter(p=>!this.sitsOut(p.id)):this.ready).filter(p=>!memberIds||memberIds.includes(p.id));
    const pages=await Promise.all(people.map(p=>p.member?null:api.getPage(p.id)));
    if(world!==app.worldPath)return;
    if(byHand&&people.some(p=>this.sitsOut(p.id)))await app.setSetting('playersSittingOut',this.out.filter(id=>!memberIds.includes(id)));
    people.forEach((p,i)=>{
      const page=pages[i]??undefined,here=this.rowOf(p);
      if(!page&&!p.member)return;
      // Someone chosen by name leaves the fight they were in, hurt as they are.
      const away=this.elsewhere(p);
      if(away&&!here)moveRow(away,this.combat,away.list.find(c=>this.isRow(c,p))!.id);
      const row=this.rowOf(p)??this.seat(p,page);
      if(p.character)wayfarer.leftOut.delete(p.character);
      // Added by hand, so an encounter's own party no longer leaves them out.
      if(save)delete row.arrived;
      const planned=memberIds&&levels?.[memberIds.indexOf(p.id)];
      if(planned&&(!here||here.arrived))row.level=planned;
    });
    if(wayfarer.party.length){linkParty(this.everyone,wayfarer.party,this.remembered,this.noNote);this.merge();}
    this.sort();
    if(save)this.save();
  }

  private fromPage(p:Page,side:Side):Combatant {
      const max = prop(p, ['hp_max', 'max_hp', 'maxhp', 'hp']);
      const hp = prop(p, ['hp']);
      return {
        id: uid(), name: p.title, side, init: null, bonus: prop(p, ['init', 'init_bonus', 'initiative']) || 0,
        max: max || 0, hp: Number.isFinite(hp) ? hp : max || 0, temp: 0, ac: prop(p, ['ac']) || 10, conditions: [], page: p.id, level:prop(p,['level'])||1, cr:String(p.props.cr??''),
      };
  }

  addFromPage(p:Page,side:Side,save=true) {
      this.combat.list.push(this.fromPage(p,side));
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
        bonus: v.init, hp: v.hp, max: v.hp, temp: 0, ac: v.ac, conditions: [], slug: e.source==='Custom'&&!e.slug.includes('@')?e.slug+'@'+(e.version??'original'):e.slug, cr:v.cr, xp:xpOf(e),
      });
    }
    this.sort();
    if(save)this.save();
  }

  /** `apart` puts it in a fight of its own, beside the one on screen. */
  async addEncounter(foes:{entry:Entry;count:number;side?:'ally'}[],start=false,memberIds?:string[],levels?:number[],name='',apart=false){
    const world=app.worldPath;
    if(apart)this.open(name);
    // Known from the start, in case a second fight joins it.
    else if(name.trim()&&!this.combat.started&&!this.combat.list.some(c=>c.side!=='party')){
      this.combat.id??=fightId();
      this.combat.name=fightName(this.others.map(f=>f.name),name);
      this.combat.customName=true;
      renumberCombats(this.fights);
    }
    if(memberIds)memberIds=this.currentIds(memberIds);
    const settled=!!memberIds&&!this.combat.started&&this.combat.list.some(c=>c.arrived);
    if(memberIds&&settled){
      // Players who came in by themselves stay only if this encounter is for them.
      const ids=memberIds,out=new Set(this.combat.list.filter(c=>c.arrived&&!ids.includes(playerId(c))).map(c=>c.character));
      for(const id of out)if(id)wayfarer.leftOut.add(id);
      this.drop(c=>!!c.arrived&&out.has(c.character)||!!c.summon&&out.has(c.summon.owner));
    }
    if(start||settled)await this.addParty(false,memberIds,levels);
    if(memberIds)this.foesOnly=!memberIds.length;
    if(world!==app.worldPath)return;
    for(const {entry,count,side} of foes)this.addCreature(entry,count,side??'foe',false);
    this.save();
    if(start&&!this.combat.started)await this.begin();
  }

  addCustom(name: string, side: Side = 'foe') {
    if (!name.trim()) return;
    this.combat.list.push({ id: uid(), name: name.trim(), side, init: null, bonus: 0, hp: 0, max: 0, temp: 0, ac: 10, conditions: [] });
    this.save();
  }

  /** Roll for everyone without a number. Party members keep what their players said. */
  rollMissing(includeParty = false,save=true,together=false,skipWaiting=false) {
    const shared=new Map<string,number>();
    if(together)for(const c of this.combat.list)if(c.init!=null)shared.set(kindOf(c),c.init-c.bonus);
    for (const c of this.combat.list) if (c.init == null && (includeParty || c.side !== 'party')) {
      if(skipWaiting&&c.side==='party'&&c.character&&wayfarer.waiting.includes(c.character))continue;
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

  /** Always review initiative and player visibility before starting. */
  async begin(where='app'){
    if(this.combat.started)return this.resume();
    const world=app.worldPath;
    if(!this.foesOnly&&!this.combat.list.some(c=>c.side==='party'))await this.addParty();
    if(world!==app.worldPath||this.combat.started||!this.combat.list.length)return;
    this.setup=where;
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
    const prior=this.previous?.combat;
    const skip=app.prefs.skipFallen;
    if(dir===-1&&prior?.started&&prior.id===this.combat.id&&prior.list.length===len&&prior.list.every((x,i)=>x.id===this.combat.list[i].id)){
      const led=stepTurn(prior.list,prior.turn,prior.round,1,skip);
      const moved=prior.turn!==this.combat.turn||prior.round!==this.combat.round;
      if(moved&&led.turn===this.combat.turn&&led.round===this.combat.round)return this.undo();
    }
    if(dir===1)this.tick('end');
    this.forget(this.here);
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
    if(!member||!this.conditions.includes(cond))return;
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
    if(gone.side==='party'&&gone.character)wayfarer.leftOut.add(gone.character);
    if(gone.summon)this.combat.removed=[...this.combat.removed??[],summonKey(gone.summon)];
    // A player's summons leave with them.
    const leaving=(c:Combatant)=>c.id===id||gone.side==='party'&&!!gone.character&&c.summon?.owner===gone.character;
    const before=this.combat.list.slice(0,this.combat.turn).filter(leaving).length;
    this.combat.list=this.combat.list.filter(c=>!leaving(c));
    if(!this.combat.list.length)return this.clear();
    if(gone.side==='party'&&!this.combat.list.some(c=>c.side==='party'))this.foesOnly=true;
    const at=this.combat.list.findIndex(c=>c.id===current);
    this.combat.turn=at>=0?at:Math.min(this.combat.turn-before,this.combat.list.length-1);
    this.save();
  }

  /** Take every player out of this fight, with their summons. */
  removeParty(){
    const gone=new Set(this.combat.list.filter(c=>c.side==='party').map(c=>c.character));
    for(const id of gone)if(id)wayfarer.leftOut.add(id);
    this.drop(c=>c.side==='party'||!!c.summon&&gone.has(c.summon.owner));
    if(!this.combat.list.length)this.clear();
    else this.save();
    this.foesOnly=true;
  }

  /** Ending preserves the roster. New encounter removes opponents. */
  end(keepPartyOnly=false) {
    const over=this.combat.started;
    this.setup='';
    this.forget(this.here);
    this.stopRolls(this.combat);
    this.foesOnly=false;
    const {id,name,customName}=this.combat;
    this.combat = { ...(id&&{id,name,customName}), list: this.combat.list.filter((c) => !keepPartyOnly||c.side === 'party').map(({order,timers,summon,sheet,...c}) => ({ ...c, init: null, conditions: [], ...(summon&&{summon:{owner:summon.owner,key:summon.key,...(summon.follows&&{follows:true})}}),
      // Conditions still on a player's sheet come back from it.
      ...(sheet&&{sheet:{...sheet,conditions:undefined}}) })), turn: 0, round: 1, started: false };
    this.save(false);
    if(over)this.publish(true);
    // Anyone who connected during the fight comes in now.
    this.absorb();
  }

  clear() {
    for(const c of this.combat.list)if(c.side==='party'&&c.character)wayfarer.leftOut.add(c.character);
    const over=this.combat.started;
    this.foesOnly=false;
    this.setup='';
    this.forget(this.here);
    this.stopRolls(this.combat);
    const {id,name,customName}=this.combat;
    this.combat = {...blank(),...(id&&{id,name,customName})};
    this.save(false);
    if(over)this.publish(true);
  }

  entry(c: Combatant) {
    return c.slug ? compendium.bySlug(c.slug) : undefined;
  }
}

export const initiative = new Initiative();

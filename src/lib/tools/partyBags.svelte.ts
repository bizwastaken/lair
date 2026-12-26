// Fetches each character's inventory from Wayfarer while something shows it.
import {wayfarer} from './wayfarer.svelte';
import type {WebItem} from './partyBags';

class PartyBags {
  /** By character, as last read. */
  held=$state.raw<Record<string,{saved:number;items:WebItem[];coins:Record<string,unknown>}>>({});
  problems=$state.raw<Record<string,string>>({});
  private campaign='';
  private loading=new Set<string>();

  /** Read every character whose sheet was saved since the last time. */
  refresh(){
    const {linked,party}=wayfarer;
    if(linked!==this.campaign){this.campaign=linked;this.held={};this.problems={};this.loading.clear()}
    if(!linked)return;
    for(const m of party)if(!this.loading.has(m.characterId)&&(!this.held[m.characterId]||this.held[m.characterId].saved!==(m.saved??0)))void this.read(linked,m.characterId);
  }
  again(){this.held={};this.problems={};this.refresh()}

  private async read(campaign:string,id:string){
    const mine=this.loading;
    mine.add(id);
    // The number before reading, so a save that lands meanwhile is read again.
    const saved=wayfarer.party.find(m=>m.characterId===id)?.saved??0;
    try{
      const bag=await wayfarer.inventory(id);
      if(campaign!==wayfarer.linked)return;
      this.held={...this.held,[id]:{saved,items:bag.items??[],coins:bag.coins??{}}};
      const {[id]:_,...rest}=this.problems;
      this.problems=rest;
    }catch(e){
      if(campaign===wayfarer.linked)this.problems={...this.problems,[id]:String(e).replace(/^Error: /,'')};
    }finally{mine.delete(id)}
  }
}
export const partyBags=new PartyBags();

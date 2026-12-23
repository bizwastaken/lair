// The Dashboard's timers. They live here so they keep counting while you are on another page.
import {app} from './store.svelte';
import {playTimerSound,readySound} from './timerSound';

interface Running {/** Below zero while counting past the end. */ left:number;total:number;name:string;/** When it reaches zero, or undefined while paused. */ end?:number;/** It has already said that time is up. */ rang?:boolean}
class DeskTimers{
  private all=$state<Record<string,Running>>({});
  private tick:ReturnType<typeof setInterval>|undefined;
  private world=$state('');
  private get(id:string){return this.world===(app.worldPath??'')?this.all[id]:undefined}
  left(id:string,total:number){return this.get(id)?.left??total}
  running(id:string){return !!this.get(id)?.end}
  start(id:string,total:number,name:string){
    if(this.world!==(app.worldPath??'')){this.all={};this.world=app.worldPath??''}
    const left=this.left(id,total)||total;
    if(app.prefs.timerSound!=='off')readySound();
    this.all[id]={left,total,name,end:Date.now()+left*1000};
    this.tick??=setInterval(()=>this.count(),250);
  }
  pause(id:string){const t=this.get(id);if(t)t.end=undefined}
  reset(id:string){delete this.all[id]}
  /** Add or take time without stopping it. */
  nudge(id:string,secs:number){const t=this.get(id);if(t)this.set(id,Math.max(Math.min(0,t.left),t.left+secs))}
  /** Change how much is left without stopping it. */
  set(id:string,left:number){
    const t=this.get(id);
    if(!t)return;
    t.left=left;
    if(left>0)t.rang=false;
    if(t.end)t.end=Date.now()+left*1000;
  }
  private count(){
    let going=false;
    const here=this.world===(app.worldPath??''),after=app.prefs.timerEnd;
    for(const t of Object.values(this.all)){
      if(!t.end)continue;
      const left=Math.ceil((t.end-Date.now())/1000)||0;
      if(left<=0){
        if(here&&!t.rang)this.ring(t.name);
        // A campaign that was closed has nobody watching, so its timers end.
        if(here&&after==='repeat'){t.left=t.total;t.end=Date.now()+t.total*1000;going=true;continue}
        if(!here||after==='stop'){t.left=0;t.end=undefined;t.rang=false;continue}
        t.rang=true;
      }
      if(left!==t.left)t.left=left;
      going=true;
    }
    if(!going){clearInterval(this.tick);this.tick=undefined}
  }
  private ring(name:string){
    const {timerMessage,timerSound,timerVolume}=app.prefs;
    playTimerSound(timerSound,timerVolume);
    if(timerMessage)app.notify((name||'The timer')+': time is up.');
  }
}
export const deskTimers=new DeskTimers();

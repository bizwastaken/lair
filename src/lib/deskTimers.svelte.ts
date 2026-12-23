// The Dashboard's timers. They live here so they keep counting while you are on another page.
import {app} from './store.svelte';

interface Running {left:number;/** When it reaches zero, or undefined while paused. */ end?:number}
class DeskTimers{
  private all=$state<Record<string,Running>>({});
  private names:Record<string,string>={};
  private tick:ReturnType<typeof setInterval>|undefined;
  private world=$state('');
  private get(id:string){return this.world===(app.worldPath??'')?this.all[id]:undefined}
  left(id:string,total:number){return this.get(id)?.left??total}
  running(id:string){return !!this.get(id)?.end}
  start(id:string,total:number,name:string){
    if(this.world!==(app.worldPath??'')){this.all={};this.world=app.worldPath??''}
    const left=this.left(id,total)||total;
    this.names[id]=name;
    this.all[id]={left,end:Date.now()+left*1000};
    this.tick??=setInterval(()=>this.count(),250);
  }
  pause(id:string){const t=this.get(id);if(t)t.end=undefined}
  reset(id:string){delete this.all[id]}
  /** Add or take time without stopping it. */
  nudge(id:string,secs:number){
    const t=this.get(id);
    if(!t)return;
    t.left=Math.max(0,t.left+secs);
    if(t.end)t.end=Date.now()+t.left*1000;
  }
  private count(){
    let going=false;
    for(const [id,t] of Object.entries(this.all)){
      if(!t.end)continue;
      const left=Math.max(0,Math.ceil((t.end-Date.now())/1000));
      if(left!==t.left)t.left=left;
      if(left)going=true;
      else{t.end=undefined;if(this.world===(app.worldPath??''))app.notify((this.names[id]||'The timer')+': time is up.')}
    }
    if(!going){clearInterval(this.tick);this.tick=undefined}
  }
}
export const deskTimers=new DeskTimers();
export const clock=(s:number)=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;

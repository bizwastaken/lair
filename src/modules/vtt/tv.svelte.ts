// The players' screen. It lives outside the VTT so it stays up while the DM reads notes.
import {mount,unmount} from 'svelte';
import {app} from '../../lib/store.svelte';
import {api} from '../../lib/api';
import {fitScreen} from '../../lib/screenFit.svelte';
import {TV_TITLE} from '../../lib/screenFit';
import {defaultSetup,readSetup,type TvSetup} from './tvView';
import type {Area,Point,Scene,Stroke} from './scene';
import TvScreen from './TvScreen.svelte';

const KEY='gamemaster-tv';
function stored():TvSetup{
  try{return readSetup(JSON.parse(localStorage.getItem(KEY)??'{}'))}catch{return defaultSetup()}
}

/** What the DM is drawing right now: a ruler, or a spell area. */
export type Shape={area?:Area;a:Point;b:Point;label:string};
/** A picture or handout shown over the map. `title` on a picture is only for the DM. */
export type TvCard={kind:'picture';src:string;title:string;/** What lies under it when it is a world map that moves. */ under?:{image:string;width:number;height:number;light?:string}}|{kind:'handout';title:string;body:string;/** The quest it was made from, so it keeps up with the journal. */quest?:string};
class Tv {
  open=$state(false);
  black=$state(true);
  /** Setting key of the battle map on the TV. Other maps can be prepared meanwhile. */
  key=$state('');
  scene=$state<Scene>();
  image=$state('');
  /** The map's video or GIF, when it moves. */
  moving=$state('');
  height=$state(800);
  live=$state<Stroke>();
  shape=$state<Shape>();
  ruler=$state(false);
  card=$state.raw<TvCard>();
  /** The handout doesn't fit even in small type. */
  crowded=$state(false);
  center=$state<Record<string,Point>>({});
  setup=$state<TvSetup>(stored());
  window=$state({width:1280,height:720});
  screen=$state({width:1920,height:1080});
  /** The size settings are open, so the map shows what would fit. */
  sizing=$state(false);
  /** The player screen's settings are open. */
  panel=$state(false);
  /** The player window, or the whole screen while there is no window yet. */
  get fullSize(){return this.open?this.window:this.screen}
  #win:Window|null=null;
  #stop=()=>{};

  remember(change:Partial<TvSetup>){
    Object.assign(this.setup,change);
    try{localStorage.setItem(KEY,JSON.stringify(this.setup))}catch{/* Only this session then. */}
  }
  clear(){
    this.key='';this.scene=undefined;this.image='';this.moving='';this.live=undefined;this.shape=undefined;this.black=true;
  }
  /** Put a picture or handout over the map. The map underneath stays as it was. */
  push(card:TvCard){
    if(!this.open)this.show();
    if(!this.open)return;
    this.crowded=false;
    this.card=card.kind==='picture'?{...card,src:new URL(card.src,document.baseURI).href}:card;
  }
  take(){this.card=undefined}
  showMap(){this.card=undefined;this.black=false}
  blackout(){this.card=undefined;this.black=true}
  show(){
    if(this.#win&&!this.#win.closed){this.#win.focus();return}
    const win=window.open('about:blank','_blank','popup,resizable=yes,width=1100,height=660');
    if(!win){app.notify('Could not open the player screen. Check popup permissions.','error');return}
    this.#win=win;
    const doc=win.document;
    doc.title=TV_TITLE;
    for(const sheet of document.querySelectorAll('link[rel="stylesheet"],style')){
      const copy=sheet.cloneNode(true) as HTMLElement;
      if(sheet instanceof HTMLLinkElement)(copy as HTMLLinkElement).href=sheet.href;
      doc.head.append(copy);
    }
    doc.documentElement.style.cssText=doc.body.style.cssText='margin:0;height:100%;overflow:hidden;background:#000';
    this.black=true;
    const host=document.createElement('div');
    host.style.display='contents';
    const view=mount(TvScreen,{target:host});
    doc.body.append(host);
    const measure=()=>{
      if(win.closed){this.close();return}
      const w={width:win.innerWidth,height:win.innerHeight},s={width:win.screen.width,height:win.screen.height};
      if(w.width!==this.window.width||w.height!==this.window.height)this.window=w;
      if(s.width!==this.screen.width||s.height!==this.screen.height)this.screen=s;
    };
    measure();
    win.addEventListener('resize',measure);
    win.addEventListener('pagehide',()=>{if(this.#win===win)this.close()},{once:true});
    win.addEventListener('keydown',e=>{
      if(e.key.toLowerCase()==='f'){e.preventDefault();void this.fullscreen()}
      if(e.key.toLowerCase()==='b'){e.preventDefault();if(this.black&&!this.card)this.showMap();else this.blackout()}
    });
    win.addEventListener('dblclick',()=>void this.fullscreen());
    // Moving between displays changes the screen without always resizing the window.
    const timer=setInterval(measure,700);
    this.#stop=()=>{clearInterval(timer);void unmount(view)};
    this.open=true;
    // A new window can start at the app's size. Put it back to its true size once it has its title.
    setTimeout(()=>void fitScreen().catch(()=>{}),500);
  }
  async fullscreen(){
    const win=this.#win;
    if(!win)return;
    try{
      if(await api.tvFullscreen(TV_TITLE))return;
      if(win.document.fullscreenElement)await win.document.exitFullscreen();
      else await win.document.documentElement.requestFullscreen();
    }catch{app.notify('Drag the player screen to the players’ display, then double-click it.','error')}
  }
  close(){
    const win=this.#win;
    this.#win=null;
    this.#stop();this.#stop=()=>{};
    this.open=false;this.ruler=false;this.card=undefined;this.clear();
    if(win&&!win.closed){win.close();void api.closePane(TV_TITLE).catch(()=>{})}
  }
}
export const tv=new Tv();

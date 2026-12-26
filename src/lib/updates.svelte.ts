import { api } from './api';
import { availableBuild, includesOurs, shouldAsk, type Build } from './releases';

const FOUND='gm-update-'+__BUILD_TIME__;
const LATER='gm-update-later';
function stored<T>(key:string):T|undefined {
  try { return JSON.parse(localStorage.getItem(key)??'null')??undefined; } catch { return undefined; }
}

class Updates {
  auto=$state(localStorage.getItem('gm-auto')!=='off');
  checking=$state(false);
  last=$state(Number(localStorage.getItem('gm-last-check-'+__BUILD_TIME__))||0);
  found=$state<Build|undefined>(stored<Build>(FOUND));
  error=$state('');
  /** The question is on screen. */
  asking=$state(false);
  installing=$state(false);
  /** Only the Windows app can replace itself. Elsewhere the download page opens. */
  readonly canInstall=$derived(!!this.found?.ready && api.backend==='sqlite' && navigator.userAgent.includes('Windows'));

  enable(on:boolean) {
    this.auto=on;
    localStorage.setItem('gm-auto',on?'on':'off');
    if(on) void this.check();
  }
  /** Looks every time the app opens, and only then, so the question never turns up in the middle of a session. */
  async start() {
    if(!this.auto || api.backend!=='sqlite') return;
    await this.check(false);
    if(shouldAsk(this.found,stored(LATER),Date.now())) this.asking=true;
  }
  async check(ask=true){
    if(this.checking) return;
    this.checking=true;
    this.error='';
    try{
      const build=availableBuild(await api.githubReleases(),__APP_VERSION__,__BUILD_TIME__,__BUILD_SHA__);
      this.found=build && await includesOurs(build,__BUILD_SHA__,api.compareBuilds) ? build : undefined;
      this.last=Date.now();
      localStorage.setItem('gm-last-check-'+__BUILD_TIME__,String(this.last));
      localStorage.setItem(FOUND,JSON.stringify(this.found??null));
      if(ask && this.found) this.asking=true;
    } catch { this.error='Could not check GitHub. Try again when connected.'; }
    finally { this.checking=false; }
  }
  later() {
    if(this.installing) return;
    if(this.found) localStorage.setItem(LATER,JSON.stringify({build:this.found.tag+this.found.sha,at:Date.now()}));
    this.asking=false;
    this.error='';
  }
  /** On success the app closes, saving as it always does, and opens again as the new version. */
  async install() {
    if(!this.found || this.installing) return;
    this.installing=true;
    this.error='';
    try { await api.installUpdate(this.found.tag); }
    catch(e) { this.error=String(e); this.installing=false; }
  }
}
export const updates=new Updates();

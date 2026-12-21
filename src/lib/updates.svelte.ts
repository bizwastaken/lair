import { api } from './api';
import { availableBuild } from './releases';

class Updates {
  auto=$state(localStorage.getItem('gm-auto')!=='off');
  checking=$state(false);
  last=$state(Number(localStorage.getItem('gm-last-check-'+__BUILD_TIME__))||0);
  available=$state(localStorage.getItem('gm-release-'+__BUILD_TIME__)||'');
  error=$state('');
  enable(on:boolean) {
    this.auto=on;
    localStorage.setItem('gm-auto',on?'on':'off');
    if(on) void this.check();
  }
  start() {
    if(this.auto && api.backend==='sqlite' && Date.now()-this.last>86400000) void this.check();
  }
  async check(){
    if(this.checking) return;
    this.checking=true;
    this.error='';
    try{
      this.available=availableBuild(await api.githubReleases(),__APP_VERSION__,__BUILD_TIME__,__BUILD_SHA__);
      this.last=Date.now();
      localStorage.setItem('gm-last-check-'+__BUILD_TIME__,String(this.last));
      localStorage.setItem('gm-release-'+__BUILD_TIME__,this.available);
    } catch { this.error='Could not check GitHub. Try again when connected.'; }
    finally { this.checking=false; }
  }
}
export const updates=new Updates();

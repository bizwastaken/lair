// Keeps the app at a size that suits the screen it is on. The choice belongs to this computer,
// not to the campaign, so a USB stick moved between a desktop and a laptop looks right on both.
import {api} from './api';
import {readChoice,sizeFor,step,type SizeChoice} from './screenFit';

const KEY='gm-screen-size-v1';
export const fit=$state<{choice:SizeChoice;size:number;auto:number}>({choice:readChoice(localStorage.getItem(KEY)),size:100,auto:100});

/** Draw every window at the chosen size. The player screen is left alone: it is measured against the TV. */
export async function fitScreen(){
  // devicePixelRatio includes the size already applied.
  fit.auto=sizeFor(screen.width,screen.height,devicePixelRatio/(fit.size/100));
  const size=fit.choice==='auto'?fit.auto:fit.choice;
  if(await api.setZoom(size/100))fit.size=size;
}
export function setSize(choice:SizeChoice){
  fit.choice=choice;
  if(choice==='auto')localStorage.removeItem(KEY);else localStorage.setItem(KEY,String(choice));
  return fitScreen();
}
export const resize=(by:1|-1)=>setSize(step(fit.size,by));

/** Fit now, and again when the window moves to another display. */
export function watchScreen(){
  let seen='';
  const look=()=>{
    const now=[screen.width,screen.height,Math.round(devicePixelRatio/(fit.size/100)*20)].join();
    if(now===seen)return;
    seen=now;
    void fitScreen().catch(()=>{});
  };
  look();
  addEventListener('resize',look);
  addEventListener('focus',look);
  document.documentElement.addEventListener('mouseenter',look);
}

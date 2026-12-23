// The sounds a timer can end with. They are made here rather than played from files, so they work offline and need no setup.
export type TimerSound='off'|'chime'|'bell'|'drum'|'horn';
let ctx:AudioContext|undefined;
/** Web views only allow sound after a click, so Start calls this. */
export function readySound(){
  try{ctx??=new AudioContext();if(ctx.state==='suspended')void ctx.resume()}catch{/* No sound on this computer. The message still shows. */}
}
interface Note {at:number;hz:number;secs:number;loud:number;type?:OscillatorType;/** Where the pitch slides to. */ to?:number;/** Seconds to reach full volume. */ rise?:number}
const bell=(at:number,hz:number,secs:number):Note[]=>[[1,.5],[2.0,.22],[2.76,.16],[5.4,.06]].map(([times,loud],i)=>({at,hz:hz*times,secs:secs/(1+i*.6),loud}));
const NOTES:Record<Exclude<TimerSound,'off'>,Note[]>={
  chime:[...bell(0,659,1.2),...bell(.22,784,1.2),...bell(.44,988,1.8)],
  bell:[...bell(0,330,3),...bell(1.1,330,3.4)],
  drum:[0,.3,.6].map(at=>({at,hz:150,to:48,secs:.45,loud:1})),
  horn:[{at:0,hz:220,secs:.5},{at:.45,hz:330,secs:1.3}].flatMap(n=>[{...n,loud:.24,type:'sawtooth' as const,rise:.07},{...n,hz:n.hz/2,loud:.3,type:'triangle' as const,rise:.07}]),
};
/** `volume` is a percentage. */
export function playTimerSound(kind:TimerSound,volume:number){
  if(kind==='off')return;
  readySound();
  if(!ctx)return;
  const out=ctx.createGain(),soft=ctx.createBiquadFilter();
  out.gain.value=volume/100*.6;
  soft.type='lowpass';soft.frequency.value=kind==='horn'?1100:9000;
  soft.connect(out);out.connect(ctx.destination);
  const start=ctx.currentTime+.03;
  let last:OscillatorNode|undefined,end=0;
  for(const n of NOTES[kind]){
    const osc=ctx.createOscillator(),gain=ctx.createGain(),at=start+n.at;
    osc.type=n.type??'sine';osc.frequency.setValueAtTime(n.hz,at);
    if(n.to)osc.frequency.exponentialRampToValueAtTime(n.to,at+n.secs*.5);
    gain.gain.setValueAtTime(.0001,at);
    gain.gain.exponentialRampToValueAtTime(n.loud,at+(n.rise??.006));
    gain.gain.exponentialRampToValueAtTime(.0001,at+n.secs);
    osc.connect(gain);gain.connect(soft);
    osc.start(at);osc.stop(at+n.secs+.02);
    if(n.at+n.secs>end){end=n.at+n.secs;last=osc}
  }
  if(last)last.onended=()=>out.disconnect();
}

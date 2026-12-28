/** Normalise mouse notches and trackpad gestures, capping large device spikes. */
export function zoomFactor(e:Pick<WheelEvent,'deltaMode'|'deltaY'|'ctrlKey'>,speed:number){
  const pixels=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?100:1);
  const change=pixels*(e.ctrlKey?.01:.0015)*speed;
  return Math.exp(-Math.max(-.45,Math.min(.45,change)));
}

// Persist preferred sizes, never the temporary limits of a smaller window.
export const minIndex=224, minCombat=370;
export function sidebarLayout(width:number,index:boolean,combat:boolean,leftPref:number,rightPref:number){
  const narrow=width<1000 && combat;
  const defaultLeft=Math.round(Math.min(266,Math.max(232,width*.175)));
  const defaultRight=Math.round(Math.min(490,Math.max(400,width*.31)));
  const leftMin=index&&!narrow?minIndex:0;
  const rightMin=combat?minCombat:0;
  const centre=Math.min(480,Math.max(360,width-leftMin-rightMin));
  const left=leftMin?Math.max(leftMin,Math.min(leftPref||defaultLeft,470,width-centre-rightMin)):0;
  const maxRight=Math.max(minCombat,Math.min(680,width-left-centre));
  const right=combat?Math.min(Math.max(minCombat,Math.min(rightPref||defaultRight,maxRight)),width):0;
  const maxLeft=Math.max(minIndex,Math.min(470,width-centre-right));
  return {left,right,maxLeft,maxRight,defaultLeft,defaultRight,centre:width-left-right};
}

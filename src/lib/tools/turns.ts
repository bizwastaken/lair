// Whose turn comes next.
type Row={side:string;hp:number;max:number};
export const fallen=(c:Row)=>c.max>0&&c.hp<=0;
/** Party members at 0 still get a turn, for their death saves. */
export const sitsOut=(c:Row,skip:boolean)=>skip&&c.side!=='party'&&fallen(c);

export function firstTurn(list:Row[],skip:boolean){
  return Math.max(0,list.findIndex(c=>!sitsOut(c,skip)));
}
export function stepTurn(list:Row[],turn:number,round:number,dir:1|-1,skip:boolean){
  // When everyone is down, step through them all rather than getting stuck.
  const passing=skip&&list.some(c=>!sitsOut(c,true));
  for(let i=0;i<list.length;i++){
    turn+=dir;
    if(turn>=list.length){turn=0;round++}
    else if(turn<0){turn=list.length-1;round=Math.max(1,round-1)}
    if(!sitsOut(list[turn],passing))break;
  }
  return {turn,round};
}

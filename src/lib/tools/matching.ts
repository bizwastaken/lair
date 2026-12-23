// Creatures of one kind that can share an initiative. Kept free of app state so it can be tested.
interface Row { id:string; name:string; side:string; init:number|null; slug?:string; summon?:object }

/** Copies of one compendium creature on the same side. Everyone else is their own kind. */
export const kindOf=(c:Row)=>c.side!=='party'&&!c.summon&&c.slug?c.side+' '+c.slug:c.id;

/** One group for each kind when they share, unless their totals already differ. */
export function groupRows<T extends Row>(list:T[],together:boolean){
  const groups:T[][]=[];
  for(const c of list){
    const same=together?groups.find(g=>kindOf(g[0])===kindOf(c)):undefined;
    if(same)same.push(c);else groups.push([c]);
  }
  return groups.flatMap(g=>g.every(c=>c.init===g[0].init)?[g]:g.map(c=>[c]));
}
export const groupName=(g:Row[])=>g.length>1?g[0].name.replace(/ \d+$/,''):g[0].name;

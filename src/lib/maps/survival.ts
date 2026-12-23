// The harder side of travel: food, finding the way, and who keeps watch. Off until the DM asks for it.
/** A d20 roll against a target, with whoever made it. */
export type Test={roll:number;bonus:number;need:number;who?:string};
export type Job={who?:string;bonus?:number};
export const jobs={guide:{name:'Guide',note:'Finds the way off the roads'},lookout:{name:'Lookout',note:'Spots trouble before it reaches them'},forager:{name:'Forager',note:'Looks for food, unless they travel fast'}} as const;
export type Role=keyof typeof jobs;
/** Kept with the campaign, so the food lasts from one journey to the next. */
export type Outfit={on:boolean;food:number;mouths:number;jobs:Partial<Record<Role,Job>>};
export const outfit=(saved?:Partial<Outfit>,party=0):Outfit=>({on:false,food:(party||4)*10,mouths:party||4,jobs:{},...saved});

export const larder={plenty:{name:'Plenty',need:10},some:{name:'Some',need:15},little:{name:'Hardly any',need:20}} as const;
export type Larder=keyof typeof larder;
type Speed='slow'|'normal'|'fast';
type Die=(sides:number)=>number;

export const passed=(t:Test)=>t.roll+t.bonus>=t.need;
const test=(job:Job|undefined,need:number,extra:number,die:Die):Test=>({roll:die(20),bonus:(Number(job?.bonus)||0)+extra,need,...(job?.who?.trim()&&{who:job.who.trim()})});

/** Finding the way across open country. Failing costs 1d6 hours. */
export function findWay(job:Job|undefined,rough:boolean,speed:Speed,hours:number,die:Die):{test:Test;lost:number}{
  const way=test(job,rough?15:10,speed==='slow'?5:speed==='fast'?-5:0,die);
  return {test:way,lost:passed(way)?0:Math.min(die(6),Math.max(1,hours-1))};
}
export const watch=(job:Job|undefined,speed:Speed,die:Die)=>test(job,12,speed==='fast'?-5:0,die);

export type Meal={test?:Test;found:number;ate:number;short:number};
/** What the day does to the food. The forager's catch is eaten first. */
export function eat(kit:Outfit,land:Larder,speed:Speed,die:Die):Meal{
  const looking=kit.jobs.forager?.who?.trim()&&speed!=='fast';
  const hunt=looking?test(kit.jobs.forager,larder[land].need,0,die):undefined;
  const found=hunt&&passed(hunt)?Math.max(1,die(6)+(Number(kit.jobs.forager?.bonus)||0)):0;
  const ate=Math.min(kit.mouths,kit.food+found);
  return {...(hunt&&{test:hunt}),found,ate,short:kit.mouths-ate};
}
export const foodDays=(kit:Outfit)=>kit.mouths>0?Math.floor(kit.food/kit.mouths):0;

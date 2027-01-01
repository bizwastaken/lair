// Gold uses Obsidian's standard ==text==. Other colours add a readable prefix.
export const tones=['gold','rose','teal','violet'] as const;
export type Tone=typeof tones[number];
export const highlightPrefix=(tone:Tone)=>tone==='gold'?'==':'=='+tone+': ';

export function* highlights(line:string){
  if(!line.includes('=='))return;
  for(const m of line.matchAll(/(?<![=\\])==(?!=)(?:(rose|teal|violet): )?([^\s=](?:[^\r\n]*?[^\s=])?)==(?!=)/g)){
    const from=m.index!,to=from+m[0].length;
    yield {from,to,start:to-2-m[2].length,end:to-2,tone:(m[1]??'gold') as Tone,text:m[2]};
  }
}

// Leave surrounding prose alone. A roll may include a signed modifier.
const amounts=/\b(?:\d{1,3})?d(?:100|20|12|10|8|6|4|3|2)\b(?:[ \t]*[+\-\u2212][ \t]*\d{1,4}\b(?![ \t]*(?:cp|sp|ep|gp|pp)\b))?|\b\d+(?:,\d{3})*(?:\.\d+)?[ \t]*(?:cp|sp|ep|gp|pp)\b/gi;
export function* tableAmounts(text:string){
  for(const m of text.matchAll(amounts)){
    const from=m.index!;
    yield {from,to:from+m[0].length,kind:/p$/i.test(m[0])?'money':'dice'};
  }
}

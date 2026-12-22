// What a community module may draw. Gamemaster renders these itself, so panels follow the
// campaign's style and a module never puts its own HTML on screen.
type Text={text:string};
export type Block=
  |({type:'heading'|'text'|'hint'}&Text)
  |{type:'divider'}
  |{type:'stat';label:string;value:string}
  |{type:'button';label:string;action:string;primary:boolean}
  |{type:'input'|'number'|'area';label:string;key:string;value:string;placeholder:string}
  |{type:'select';label:string;key:string;value:string;options:string[]}
  |{type:'toggle';label:string;key:string;value:boolean}
  |{type:'list';items:{text:string;note?:string;detail?:string}[]}
  |{type:'table';columns:string[];rows:string[][]}
  |{type:'row';blocks:Block[]};

const str=(v:unknown,max=4000)=>v==null?'':String(v).slice(0,max);
const list=(v:unknown,max:number)=>Array.isArray(v)?v.slice(0,max):[];

/** Keep what we know how to draw and drop the rest. */
export function readBlocks(value:unknown,depth=0):Block[]{
  const out:Block[]=[];
  for(const raw of list(value,200)){
    if(!raw||typeof raw!=='object')continue;
    const b=raw as Record<string,unknown>,label=str(b.label,200),key=str(b.key,80);
    switch(b.type){
      case 'heading':case 'text':case 'hint':out.push({type:b.type,text:str(b.text)});break;
      case 'divider':out.push({type:'divider'});break;
      case 'stat':out.push({type:'stat',label,value:str(b.value,200)});break;
      case 'button':if(b.action)out.push({type:'button',label,action:str(b.action,80),primary:b.primary===true});break;
      case 'input':case 'number':case 'area':if(key)out.push({type:b.type,label,key,value:str(b.value,20000),placeholder:str(b.placeholder,200)});break;
      case 'toggle':if(key)out.push({type:'toggle',label,key,value:b.value===true});break;
      case 'select':if(key)out.push({type:'select',label,key,value:str(b.value,200),options:list(b.options,200).map(o=>str(o,200))});break;
      case 'list':out.push({type:'list',items:list(b.items,500).map(i=>typeof i==='object'&&i?
        {text:str((i as Record<string,unknown>).text,500),note:str((i as Record<string,unknown>).note,80)||undefined,detail:str((i as Record<string,unknown>).detail,200)||undefined}:{text:str(i,500)})});break;
      case 'table':out.push({type:'table',columns:list(b.columns,12).map(c=>str(c,100)),rows:list(b.rows,500).map(r=>list(r,12).map(c=>str(c,500)))});break;
      case 'row':if(depth<2)out.push({type:'row',blocks:readBlocks(b.blocks,depth+1)});
    }
  }
  return out;
}

import {syntaxTree} from '@codemirror/language';
import type {EditorState} from '@codemirror/state';

export const routeColumns='| Route A | Route B |\n| --- | --- |\n|  |  |\n';

function cells(line:string){
  const text=line.trim();
  const separators=[...text.matchAll(/(?<!\\)(?:\\\\)*\|/g)].map(match=>match.index!+match[0].length-1);
  if(separators[0]!==0)separators.unshift(-1);
  if(separators.at(-1)!==text.length-1)separators.push(text.length);
  return separators.slice(1).map((end,i)=>text.slice(separators[i]+1,end).trim());
}

/** Append a column to a GFM table and put the caret in the new header. */
export function addTableColumn(state:EditorState,at:number){
  let node=syntaxTree(state).resolveInner(at,1);
  while(node.name!=='Table'&&node.parent)node=node.parent;
  if(node.name!=='Table')return null;
  const from=state.doc.lineAt(node.from).from;
  const to=state.doc.lineAt(node.to).to;
  const lines=state.sliceDoc(from,to).split('\n');
  const [header,divider,...body]=lines.map(cells);
  if(!divider||header.length!==divider.length)return null;
  const row=(values:string[])=>'| '+values.join(' | ')+' |';
  const newHeader=row(header);
  const padding=(values:string[])=>Array.from({length:header.length},(_,i)=>values[i]??'');
  const insert=[row([...header,'']),row([...divider,'---']),
    ...body.map(values=>row([...padding(values),'',...values.slice(header.length)]))].join('\n');
  return {changes:{from,to,insert},selection:{anchor:from+newHeader.length+1}};
}

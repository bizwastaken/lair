export type InlineEncounter={name:string;creatures:{count:number;name:string}[]};

// Only preview complete blocks in the vault's simple count/name format.
// Unknown syntax stays editable, never silently deploy part of an encounter.
export function sessionBlock(source:string):InlineEncounter|'quests'|undefined{
  if(source==='```quests\n```')return 'quests';
  const lines=source.split('\n').map(s=>s.trim()).filter(Boolean);
  if(lines.shift()!=='```encounter'||lines.pop()!=='```')return;
  const name=/^name:\s*(.+)$/.exec(lines.shift()??'')?.[1];
  if(!name||lines.shift()!=='creatures:')return;
  const creatures:InlineEncounter['creatures']=[];
  for(const row of lines){
    const match=/^-\s+(\d+):\s*(.*)$/.exec(row);
    if(!match||+match[1]<1||+match[1]>99)return;
    const label=match[2].replace(/^(["'])(.*)\1$/,'$2').replace(/^\[\[([^|\]]+)(?:\|[^\]]+)?\]\]$/,'$1').trim();
    creatures.push({count:+match[1],name:label});
  }
  return creatures.length?{name,creatures}:undefined;
}

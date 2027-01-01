// Use the same spellings as the vault in both editors and the reader.
const definitions = [
  ['secret', 'Secret', 'Hidden in player view'],
  ['read-aloud', 'Read aloud', 'Boxed narration'],
  ['scene', 'Scene', "What it looks like, who's there and what's there"],
  ['puzzle', 'Puzzle', 'Clues, solution and consequences (DM only)'],
  ['clue', 'Clue', 'Evidence the party can discover'],
  ['location', 'Location', 'Link a place in a scene'],
  ['place-summary', 'Place summary', 'What matters on arrival'],
  ['encounter', 'Encounter', 'Opposition and objectives'],
  ['check', 'Skill check', 'DC, success and consequences'],
  ['hazard', 'Hazard', 'Trigger, effect and escape'],
  ['harvest', 'Harvest', 'Yield and gathering method'],
  ['treasure', 'Treasure', 'Rewards and ownership'],
  ['rumour', 'Rumour', 'What people say'],
  ['quest','Quest','Goal, stakes and deadline'],
  ['npc','NPC','Voice, manner and motive'],
  ['combat','Combat','Tactics and reinforcements'],
  ['tactics','Tactics','Opening, during combat and retreat'],
  ['loot','Loot','Coins, gear and rewards'],
  ['handout','Handout','Show it on the player screen'],
  ['spell','Spell','Casting details and effects'],
  ['lore','Lore','History or legend'],
  ['rules','Rules','Rulings and quick references'],
  ['todo','To do','Things to follow up'],
  ['tip','Tip','A helpful suggestion'],
  ['warning','Warning','Something to watch for'],
  ['danger','Danger','Immediate threat'],
  ['success','Success','What happens on a success'],
  ['failure','Failure','Cost or consequence'],
  ['quote','Quote','Dialogue to deliver'],
  ['question','Question','An open question'],
  ['info','Info','Background context'],
  ['abstract','Summary','The essentials'],
  ['example','Example','A worked example'],
  ['aside','Aside','A brief digression'],
  ['note', 'Note', 'A reference or reminder'],
] as const;

const aliases=new Map(Object.entries({
  dm:'secret',gm:'secret',hidden:'secret',boxed:'read-aloud',read:'read-aloud',narrate:'read-aloud',
  tactic:'tactics',investigation:'clue',investigate:'clue',hook:'quest',objective:'quest',character:'npc',person:'npc',battle:'combat',fight:'combat',
  reward:'loot',item:'loot',place:'location',area:'location',room:'location',rumor:'rumour',
  summary:'abstract',tldr:'abstract',caution:'warning',attention:'warning',important:'tip',hint:'tip',
  fail:'failure',missing:'failure',error:'danger',cite:'quote',faq:'question',help:'question'
}));
export function calloutKind(id:string){const key=id.toLowerCase();return aliases.get(key)??key}

/** What an empty callout asks for until something is written in it. */
export function calloutHint(kind:string,header=''){
  const title=header.split('\n',1)[0].replace(/^> ?\[![\w-]+\][+-]?\s*/,'').trim().toLowerCase();
  if(kind==='secret'&&title==='background')return 'What really happened before the party arrived.';
  if(kind==='read-aloud'&&title==='read aloud')return 'What does it look like? What can the party hear or smell?';
  return kind==='secret'?'What do only you know?':kind==='read-aloud'?'What do the players see and hear?':definitions.find(([id])=>id===kind)?.[2]??'Write something here';
}

// Plain Markdown keeps prep editable in the note and in exported files.
const prepFields:Record<string,string[]>={
  scene:['What it looks like',"Who's there","What's there"],
  puzzle:['Objective','Clues','Solution','Consequences'],
  encounter:['Opposition','Objective','Tactics','Outcome'],
  treasure:['Reward','Value','Where to find it','Claimed by'],
};

export const calloutBlocks = definitions.map(([id, label, detail]) => {
  const fields=prepFields[id];
  const text='> [!'+id+'] '+label+'\n> '+(fields?.map(field=>'- **'+field+':** ').join('\n> ')??'');
  return {label,detail,hint:detail,text,cursor:fields?text.indexOf('\n',text.indexOf('\n')+1):text.length};
});

// Older templates stored a hint in the quoted line. Only the reserved prompt
// syntax on its own line is a placeholder. Ordinary GM comments stay editable.
export const quotedPrompt=/^> +%%\? (.+) %%[ \t]*$/;

// GM reference only. Player view always uses the full Markdown renderer with secrets off.
export interface NoteCallout { kind:string; label:string; body:string; start:number }

/** Callouts with something in them. `empty` adds the ones still to be written, for the editor to draw. */
export function noteCallouts(markdown:string,empty=false):NoteCallout[] {
  if (!markdown.includes('[!')) return [];
  // Keep offsets aligned with CodeMirror even across multiline GM comments.
  const lines=markdown.replaceAll('\r\n','\n').replace(/%%[\s\S]*?%%/g,comment=>comment.replace(/[^\n]/g,' ')).split('\n');
  const raw=empty?markdown.replaceAll('\r\n','\n').split('\n'):[];
  const out:NoteCallout[]=[];
  let fence='',offset=0;
  for(let i=0;i<lines.length;i++){
    const line=lines[i],start=offset;
    offset+=line.length+1;
    if(fence){
      if(line.trim().startsWith(fence)&&!line.replaceAll(fence[0],'').trim())fence='';
      continue;
    }
    const block=/^\s*(\x60{3,}|~{3,})/.exec(line);
    if(block){fence=block[1];continue}
    const marker=/^> ?\[!([\w-]+)\]/.exec(line);
    if(!marker)continue;
    const first=i;
    while(lines[i+1]?.startsWith('>')&&!/^> ?\[!/.test(lines[i+1]))offset+=lines[++i].length+1;
    const written=(from:string[])=>from.slice(first+1,i+1).some(s=>s.slice(1).trim());
    const prompt=empty&&first+1===i&&quotedPrompt.test(raw[i]);
    if(!written(lines)&&(!empty||written(raw)&&!prompt))continue;
    const kind=calloutKind(marker[1]);
    const label=definitions.find(([key])=>key===kind)?.[1]??kind;
    out.push({start,kind,label,body:(prompt?raw:lines).slice(first,i+1).join('\n')});
  }
  return out;
}

/** Preserve the surrounding callout when replacing text inside its body.
 * Full blocks, other quotes and fenced examples keep the normal paste behaviour. */
export function calloutPaste(markdown:string,{from,to}:{from:number;to:number},input:string){
  const block=noteCallouts(markdown,true).find(c=>from>c.start&&to<=c.start+c.body.length);
  if(!block)return input;
  const headerEnd=block.start+block.body.split('\n',1)[0].length;
  if(from<headerEnd)return input;
  const lineStart=markdown.lastIndexOf('\n',from-1)+1;
  const atHeader=from===headerEnd;
  // A bare header is also the empty callout's click target.
  if(atHeader&&block.body.includes('\n'))return input;
  const lines=input.replace(/\r\n?/g,'\n').split('\n');
  // A copied range can start in the middle of a quoted line. Reuse one
  // existing level of quotation without flattening nested quotes or callouts.
  const quoted=(line:string)=>/^>(?: |$)/.test(line);
  const copied=lines.length>1&&lines.slice(1).some(quoted)&&lines.slice(1).every(l=>!l.trim()||quoted(l));
  if(copied&&!lines.some(l=>/^> ?\[!/.test(l))){
    for(let i=0;i<lines.length;i++)lines[i]=lines[i].replace(/^> ?/,'');
  }
  const prefix=atHeader?'\n> ':from===lineStart?'> ':'';
  return prefix+lines.map((line,i)=>{
    // A literal [!...] at the start of a paragraph must not end a GM secret.
    if((i||prefix||/^> ?$/.test(markdown.slice(lineStart,from)))&&line.startsWith('[!'))return '\\'+line;
    return line;
  }).join('\n> ');
}

export function cues(markdown:string){
  return noteCallouts(markdown).map(c=>c.body);
}

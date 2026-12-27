// Journal notes on a battlemap. Only the DM sees them.
import {areaStart,type MapNote,type Point,type Scene} from './scene.ts';

export const noteKinds={
  journal:{label:'Journal',icon:'notebook-text',ink:'#4f5b4a',done:'Done',start:''},
  trap:{label:'Trap',icon:'triangle-alert',ink:'#b0452f',done:'Triggered',start:'**Trigger:** \n**Notice:** DC \n**Disarm:** DC \n**Effect:** '},
  loot:{label:'Loot',icon:'coins',ink:'#a8761d',done:'Taken',start:'**Coins:** \n**Items:**\n- [ ] '},
  fight:{label:'Fight',icon:'swords',ink:'#7d2f3b',done:'Finished',start:'**Foes:** \n**Tactics:** \n**Reward:** '},
  person:{label:'Person',icon:'user-round',ink:'#33658a',done:'Met',start:'**Wants:** \n**Knows:** '},
  secret:{label:'Secret',icon:'eye-closed',ink:'#6d5688',done:'Found',start:'**Found by:** \n**Leads to:** '},
  clue:{label:'Clue',icon:'search',ink:'#2f7a78',done:'Found',start:'**Points to:** \n**Found by:** '},
  puzzle:{label:'Puzzle',icon:'puzzle',ink:'#5b6b2c',done:'Solved',start:'**Setup:** \n**Answer:** \n**Hint:** '},
  lock:{label:'Lock',icon:'lock-keyhole',ink:'#6b5a45',done:'Unlocked',start:'**Key:** \n**Pick:** DC \n**Break:** DC '},
} as const;
export type NoteKind=keyof typeof noteKinds;
export const kindOf=(note:{kind?:string})=>noteKinds[note.kind as NoteKind]??noteKinds.journal;

// What loot started with before it had an Items heading.
const oldStarts:Record<string,string>={loot:'**Coins:** \n- [ ]'};
/** Nothing written yet, or only the headings a kind starts with. */
export const untouched=(note:{kind?:string;text:string})=>{
  const text=note.text.trim();
  return !text||text===kindOf(note).start.trim()||text===oldStarts[note.kind??''];
};

/** Change what a note is. Its starting headings change with it until something is written. */
export function setKind(note:MapNote,kind:NoteKind){
  if(untouched(note)&&!note.page)note.text=noteKinds[kind].start;
  note.kind=kind;
}

/** Its own name, or else the first line written in it, without the formatting. */
export function noteName(note:MapNote){
  if(note.title?.trim())return note.title.trim();
  if(untouched(note))return kindOf(note).label;
  for(const line of note.text.split('\n')){
    const plain=line.replace(/^\s*(?:#{1,6}\s+|>\s*(?:\[![^\]]*\][+-]?\s*)?|[-*+]\s+(?:\[.\]\s*)?|\d+\.\s+)/,'').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/[*_`~]+/g,'').trim();
    if(plain)return plain;
  }
  return kindOf(note).label;
}

/** The nearest middle, corner or side of a square. `free` puts it exactly where it was let go. */
export function noteSpot(p:Point,scene:Scene,height:number,free=false):Point{
  const inside={x:Math.max(0,Math.min(1200,p.x)),y:Math.max(0,Math.min(height,p.y))};
  return free||!scene.snap?inside:areaStart('circle',inside,scene,height);
}
/** How wide a marker is, so it sits inside its square without getting tiny or huge. */
export const markerSize=(scene:Scene)=>Math.max(24,Math.min(42,1200/scene.grid*.74));

/** Whether any fog has been put down, over the whole map or by hand. */
export const covered=(scene:Pick<Scene,'fog'|'strokes'>)=>scene.fog||scene.strokes.some(s=>!s.reveal);

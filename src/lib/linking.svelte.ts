// Asks what a link to a note that isn't written yet should become.
// LinkedNote.svelte draws the question, in whichever window the link is in.
import {activePane} from './panes.svelte';

export interface Linked {typeId:string;kind:string;/** Go to the note once it is made. */open:boolean}
export const linking=$state<{open:{title:string;pane?:string;answer:(choice:Linked|null)=>void}|null}>({open:null});

/** What to make, or null when cancelled. Nothing is saved before this answers. */
export function askLinked(title:string):Promise<Linked|null>{
  linking.open?.answer(null);
  return new Promise(done=>{
    const question={title,pane:activePane(),answer(choice:Linked|null){
      if(linking.open?.answer===question.answer)linking.open=null;
      done(choice);
    }};
    linking.open=question;
  });
}

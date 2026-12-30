// Asks what something new is called before it is made, so nothing is saved as “New Tavern”.
// NameDialog.svelte draws the question, in whichever window it was asked from.
import {activePane} from './panes.svelte';

export interface Naming {
  /** What is being made, such as Tavern. */
  kind:string;
  icon?:string;
  /** Filled in and selected, for things that are usually numbered, such as sessions. */
  suggestion?:string;
  /** It exists already and is getting another name. */
  rename?:boolean;
  save?:boolean;
  /** Notes are linked by name, so the dialog says when a name is taken. */
  note?:boolean;
  /** The note being renamed. Its own name does not count as taken. */
  self?:string;
}
export const naming=$state<{open:(Naming & {pane?:string;answer:(name:string|null)=>void})|null}>({open:null});

/** The name typed, or null when cancelled. Nothing should be saved before this answers. */
export function askName(about:Naming):Promise<string|null>{
  naming.open?.answer(null);
  return new Promise(done=>{
    const question={...about,pane:activePane(),answer(name:string|null){
      if(naming.open?.answer===question.answer)naming.open=null;
      done(name?.trim()||null);
    }};
    naming.open=question;
  });
}

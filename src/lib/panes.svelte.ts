// The main window owns all stores. Each secondary window hosts one live DOM subtree.
export const detached=$state<Record<string,boolean>>({});
type WindowPane={toggle:(at?:{x:number;y:number})=>void; reset:()=>void; active:()=>boolean; focus:()=>void};
export const panes=new Map<string,WindowPane>();
/** The window of a popped-out note. */
export const noteKey=(id:string)=>'note:'+id;
export function activePane(){
  for(const [id,pane] of panes)if(pane.active())return id;
}
export function focusPane(id:string){
  if(!detached[id])return false;
  panes.get(id)?.focus();
  return true;
}
export function returnPanes(){
  for(const [key,pane] of panes)if(detached[key])pane.reset();
}

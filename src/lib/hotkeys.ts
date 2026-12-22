// Shortcuts are stored by physical key (`Alt+KeyI`): on a Mac, Option + letter
// changes e.key but never e.code. `Mod` is Ctrl on Windows and Cmd on a Mac.
export interface Hotkey {id:string;label:string;group:string;combo:string}
type Press=Pick<KeyboardEvent,'code'|'altKey'|'ctrlKey'|'metaKey'|'shiftKey'>;

export function comboOf(e:Press){
  if(/^(Alt|Control|Meta|Shift)(Left|Right)?$/.test(e.code))return '';
  return [(e.ctrlKey||e.metaKey)&&'Mod',e.altKey&&'Alt',e.shiftKey&&'Shift',e.code].filter(Boolean).join('+');
}

/** Used by the editor, note tabs and the system, so they can't be reassigned. */
const RESERVED:Record<string,string>={
  'Mod+KeyP':'Search','Mod+KeyW':'Close note tab','Mod+Shift+KeyT':'Reopen closed tab','Mod+Tab':'Switch note tabs',
  'Mod+KeyE':'Lock note','Mod+KeyS':'Save note','Mod+KeyB':'Bold','Mod+KeyI':'Italic','Mod+KeyZ':'Undo','Mod+KeyY':'Redo',
  'Mod+Shift+KeyZ':'Redo','Mod+KeyX':'Cut','Mod+KeyC':'Copy','Mod+KeyV':'Paste','Mod+KeyA':'Select all','Mod+Shift+Period':'Fold section',
  'Alt+Shift+ArrowUp':'Move section','Alt+Shift+ArrowDown':'Move section','Alt+KeyR':'Roll in Sidekick','Alt+F4':'Close Gamemaster',
  'Mod+KeyQ':'Quit'
};

/** Why a combination can't be used, or '' when it can. */
export function comboProblem(combo:string,id:string,keys:Hotkey[]):string{
  if(!/^(Mod\+)?(Alt\+)?(Shift\+)?\w+$/.test(combo)||!/^(Mod|Alt)\+/.test(combo))return 'Include Ctrl, Cmd or Alt.';
  if(RESERVED[combo])return `Already used for ${RESERVED[combo]}.`;
  const other=keys.find(k=>k.id!==id&&k.combo===combo);
  return other?`Already used for ${other.label}.`:'';
}

/** Apply the saved changes. An empty saved value means "no shortcut". */
export function withCustom(keys:Hotkey[],custom:Record<string,string>):Hotkey[]{
  return keys.map(k=>Object.hasOwn(custom,k.id)?{...k,combo:custom[k.id]}:k);
}

const NAMES:Record<string,string>={ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Slash:'/',Comma:',',Period:'.',
  Semicolon:';',Quote:"'",Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',Backquote:'`'};
export function comboLabel(combo:string,mac=false):string{
  return combo.split('+').filter(Boolean).map(part=>part==='Mod'?(mac?'⌘':'Ctrl'):part==='Alt'?(mac?'⌥':'Alt'):
    NAMES[part]??part.replace(/^(Key|Digit)/,'')).join(' + ');
}

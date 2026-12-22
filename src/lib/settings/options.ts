// The simple options, in the order they appear. Each `key` is a field of Prefs (prefs.ts).
import type {Prefs} from '../prefs';
export interface Option {
  tab:string; section?:string; key:Exclude<keyof Prefs,'hotkeys'>; label:string; hint?:string;
  choices?:[string,string][]; unit?:string; module?:string;
}
export const OPTIONS:Option[]=[
  {tab:'general',key:'startView',label:'When a campaign opens',hint:'Pick up at the last note, or start at the dashboard.',choices:[['last','Last note'],['home','Dashboard']]},
  {tab:'general',key:'confirmDelete',label:'Ask before deleting a note',hint:'Deleted notes stay in Note history either way.'},
  {tab:'general',key:'toastSeconds',label:'How long messages stay',unit:' s'},

  {tab:'editor',section:'Writing',key:'formatBar',label:'Formatting bar',hint:'Show formatting buttons when you select text.'},
  {tab:'editor',section:'Writing',key:'autoPair',label:'Close brackets and quotes for you',hint:'Also pairs Markdown marks such as ** and _.'},
  {tab:'editor',section:'Writing',key:'spellcheck',label:'Check spelling',hint:'Uses the languages set up on this computer.'},
  {tab:'editor',section:'Display',key:'lineNumbers',label:'Show line numbers'},
  {tab:'editor',section:'Display',key:'openLocked',label:'Open notes locked',hint:'Notes open for reading. Unlock one to edit it. New notes always open ready to write.'},

  {tab:'files',section:'Links',key:'linkTarget',label:'Clicking a link',hint:'Ctrl or Cmd click always opens beside.',choices:[['here','Opens here'],['beside','Opens beside']]},
  {tab:'files',section:'Links',key:'unlinked',label:'Suggest missing links',hint:'List notes that mention each other without a link, under Connections.'},
  {tab:'files',section:'New notes',key:'newNoteType',label:'Type for a note made from a link',hint:'Used when you click a link to a note that does not exist yet.'},

  {tab:'interface',section:'Settings',key:'settingsWindow',label:'Open settings in its own window',hint:'Handy on a second screen, so you can watch changes as you make them.'},
  {tab:'interface',section:'Toolbar',key:'navButtons',label:'Back and forward buttons'},
  {tab:'interface',section:'Toolbar',key:'sidekickButton',label:'Sidekick button',hint:'Sidekick stays in the Tools menu when this is off.'},
  {tab:'interface',section:'Toolbar',key:'shortcutHints',label:'Show shortcuts in menus'},
  {tab:'interface',section:'Notes sidebar',key:'showPinned',label:'Pinned notes'},
  {tab:'interface',section:'Notes sidebar',key:'showAssets',label:'Assets',hint:'Encounters, shops, roll tables and templates.'},
  {tab:'interface',section:'Notes sidebar',key:'showLibrary',label:'Library',hint:'Compendium and rules glossary.'},
  {tab:'interface',section:'Notes sidebar',key:'showCounts',label:'Number of notes in each group'},
  {tab:'interface',section:'Motion',key:'reduceMotion',label:'Reduce motion',hint:'Turn off fades and slides.'},

  {tab:'core:initiative',module:'initiative',key:'skipFallen',label:'Skip fallen creatures',hint:'Creatures at 0 HP lose their turn. Players at 0 HP still get theirs.'},
  {tab:'core:dice',module:'dice',key:'diceLog',label:'Rolls to keep in the log'},
  {tab:'core:soundbar',module:'soundbar',section:'Volume levelling',key:'levelMusic',label:'Level background music',hint:'Songs from different sources all play at the same loudness.'},
  {tab:'core:soundbar',module:'soundbar',section:'Volume levelling',key:'levelAmbience',label:'Level ambience',hint:'Off to begin with, so quiet ambience stays quiet.'},
  {tab:'core:soundbar',module:'soundbar',section:'Volume levelling',key:'soundTarget',label:'Loudness to aim for',hint:'Lower is quieter.',unit:' LUFS'},
  {tab:'core:soundbar',module:'soundbar',section:'Volume levelling',key:'soundEven',label:'Even out loud and quiet parts',hint:'Also brings the peaks and quiet stretches inside each levelled song closer together.'},
  {tab:'core:soundbar',module:'soundbar',section:'Playback',key:'oneBackground',label:'One background song at a time',hint:'A new song fades out the old one. Ambience always layers.'},
  {tab:'core:soundbar',module:'soundbar',section:'Playback',key:'fadeSeconds',label:'Fade between tracks',unit:' s'},
  {tab:'core:travel',module:'travel',key:'travelPace',label:'Usual pace',hint:'Travel starts here each time it opens.',choices:[['Slow','Slow'],['Normal','Normal'],['Fast','Fast']]},
  {tab:'core:previews',module:'previews',key:'previewDelay',label:'Wait before showing a preview',unit:' ms'}
];

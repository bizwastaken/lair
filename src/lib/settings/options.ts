// The simple options, in the order they appear. Keep this list short: add one only for something people disagree about,
// never for what the tool's own buttons already set (those are remembered in Prefs without a row here).
// Each `key` is a field of its store: Prefs (prefs.ts) unless `store` says otherwise.
// A tool's options are on the page `core:<module id>`, which also opens from the tool itself (ToolOptions.svelte).
import {sessionLayouts} from '../editor/sessionLayout.ts';
import type {StoreName} from './optionStore.svelte';
export interface Option {
  tab:string; /** Other pages that show it too. */ also?:string[]; section?:string; label:string; hint?:string;
  /** Where it is saved. Left out, it is a field of Prefs. */ store?:StoreName;
  key:string; choices?:[string,string][]; unit?:string;
  /** Any number of the choices can be on. */ many?:boolean;
}
export const OPTIONS:Option[]=[
  {tab:'general',section:'Display',key:'startView',label:'Start page',hint:'Choose what to display when you open a campaign.',choices:[['last','Last note'],['home','Dashboard']]},
  {tab:'general',section:'Display',key:'reduceMotion',label:'Reduce motion',hint:'Turn off fades and slides.'},
  {tab:'general',section:'Notes',key:'confirmDelete',label:'Ask before deleting a note',hint:'You can restore deleted notes from Note history.'},

  {tab:'editor',section:'While you write',key:'formatBar',label:'Formatting bar',hint:'Show formatting buttons when you select text.'},
  {tab:'editor',section:'While you write',key:'autoPair',label:'Close brackets and quotation marks',hint:'Automatically add the closing character when you type a bracket, quotation mark or formatting pair.'},
  {tab:'editor',section:'While you write',key:'spellcheck',label:'Check spelling',hint:'Uses the languages set up on this computer.'},
  {tab:'editor',section:'Opening and creating',key:'sessionLayout',label:'Default session layout',hint:'Applies to new session notes in this campaign. Use Layout on an existing session to change its view.',choices:sessionLayouts.map(([id,label])=>[id,label])},
  {tab:'editor',section:'Opening and creating',key:'openLocked',label:'Open existing notes locked',hint:'Prevents accidental changes. Unlock a note to edit it. New notes always open for editing.'},
  {tab:'editor',section:'Opening and creating',key:'newNoteType',label:'Default note type for new links',hint:'Select the note type suggested when you follow a link to a new note.'},

  {tab:'core:initiative',section:'Tracker',key:'fightRows',label:'Initiative list size',choices:[['small','Small'],['normal','Normal'],['large','Large']]},
  {tab:'core:initiative',section:'Tracker',key:'fightBudget',label:'Show encounter difficulty',hint:'Display the difficulty and total experience points (XP) above the initiative list.'},
  {tab:'core:initiative',section:'Turns',key:'skipFallen',label:'Skip creatures with no hit points',hint:'Creatures with 0 hit points lose their turn. Player characters still take theirs.'},
  {tab:'core:initiative',section:'Turns',store:'world',key:'initiativeTogether',label:'Share initiative for identical creatures',hint:'Roll once for all creatures of the same kind. Identical creatures act on the same initiative count.'},

  {tab:'core:creatures',key:'creatureFollow',label:'Follow initiative turns',hint:'Show the current creature’s stat block. During a player’s turn, show the next creature.'},
  {tab:'core:creatures',also:['core:statblocks','core:compendium'],section:'Stat blocks',key:'statText',label:'Text size',unit:'%'},
  {tab:'core:creatures',also:['core:statblocks','core:compendium'],section:'Stat blocks',key:'statTabs',label:'Separate actions and traits into tabs',hint:'Turn this off to see the full stat block at once.'},

  {tab:'core:vtt',section:'Controls',store:'table',key:'rail',label:'Show the left toolbar',hint:'Press Q to open the full tools menu, even when the toolbar is hidden.'},
  {tab:'core:vtt',also:['core:cartography','core:boards'],section:'Controls',store:'table',key:'zoomSpeed',label:'Mouse wheel zoom speed',hint:'Applies to battle maps, world maps, boards, webs and the timeline.',unit:'%'},
  {tab:'core:vtt',section:'Controls',store:'table',key:'turnBar',label:'Show turn order during combat'},
  {tab:'core:vtt',section:'Your view of the map',store:'table',key:'shade',label:'Fog darkness on your map',hint:'Players always see solid black.',unit:'%'},
  {tab:'core:vtt',section:'Your view of the map',store:'table',key:'skyHere',label:'Show weather on your map',hint:'Weather effects remain visible on the player display.'},
  {tab:'core:vtt',also:['core:cartography'],section:'Your view of the map',store:'table',key:'moveHere',label:'Play moving maps on your screen',hint:'Turn this off if a video map slows your computer. It keeps playing on the player display.'},

  {tab:'core:soundbar',section:'Playback',key:'oneBackground',label:'Play one song at a time',hint:'Starting a song fades out the previous one. Ambient sounds can still play together.'},
  {tab:'core:soundbar',section:'Playback',key:'fadeSeconds',label:'Fade between tracks',unit:' s'},

  {tab:'core:travel',key:'travelUnit',label:'Distance unit',choices:[['mi','Miles'],['km','Kilometres']]},
  {tab:'core:travel',key:'restChance',label:'Chance a long rest is interrupted',unit:'%'},

  {tab:'core:threads',key:'threadKinds',label:'Thread types to display',hint:'Search includes all thread types, even those hidden here.',many:true,choices:[['Thread','Your threads'],['Promise','Promises'],['Loose end','Loose ends'],['Task','Tasks'],['Objective','Objectives'],['Event','Events']]},

  {tab:'core:shops',key:'shopVariation',label:'Random price variation',hint:'Each item’s price can increase or decrease by up to this percentage.',unit:'%'},

  {tab:'core:boards',key:'boardSnap',label:'Align cards to the grid',hint:'Hold Alt while dragging a card to temporarily reverse this setting.'}
];
/** Every option on a page. */
export const optionsOn=(tab:string)=>OPTIONS.filter(o=>o.tab===tab||o.also?.includes(tab));

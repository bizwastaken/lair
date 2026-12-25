// The simple options, in the order they appear. Each `key` is a field of its store: Prefs (prefs.ts) unless `store` says otherwise.
// A tool's options are on the page `core:<module id>`, which also opens from the tool itself (ToolOptions.svelte).
import type {StoreName} from './optionStore.svelte';
export interface Option {
  tab:string; /** Other pages that show it too. */ also?:string[]; section?:string; label:string; hint?:string;
  /** Where it is saved. Left out, it is a field of Prefs. */ store?:StoreName;
  key:string; choices?:[string,string][]; unit?:string;
  /** Any number of the choices can be on. */ many?:boolean;
}
export const OPTIONS:Option[]=[
  {tab:'general',key:'startView',label:'Start page',hint:'Choose what to display when you open a campaign.',choices:[['last','Last note'],['home','Dashboard']]},
  {tab:'general',key:'confirmDelete',label:'Ask before deleting a note',hint:'You can restore deleted notes from Note history.'},
  {tab:'general',key:'toastSeconds',label:'Notification duration',hint:'Choose how long messages stay on screen.',unit:' s'},

  {tab:'editor',section:'Writing',key:'formatBar',label:'Formatting bar',hint:'Show formatting buttons when you select text.'},
  {tab:'editor',section:'Writing',key:'autoPair',label:'Automatically close brackets and quotation marks',hint:'Also adds a matching symbol when you type ** for bold or _ for italics.'},
  {tab:'editor',section:'Writing',key:'spellcheck',label:'Check spelling',hint:'Uses the languages set up on this computer.'},
  {tab:'editor',section:'Display',key:'lineNumbers',label:'Show line numbers'},
  {tab:'editor',section:'Display',key:'openLocked',label:'Open existing notes in read-only mode',hint:'Unlock a note to edit it. New notes always open for editing.'},

  {tab:'files',section:'Links',key:'linkTarget',label:'Open note links in',hint:'Hold Ctrl on Windows or Command on Mac while clicking a link to open it beside the current note.',choices:[['here','Current pane'],['beside','New pane beside this one']]},
  {tab:'files',section:'Links',key:'unlinked',label:'Suggest links between notes',hint:'Connections lists notes that mention each other without a link.'},
  {tab:'files',section:'New notes',key:'newNoteType',label:'Default note type for new links',hint:'Applies when you follow a link to a note that does not exist yet.'},

  {tab:'interface',section:'Settings',key:'settingsWindow',label:'Open Settings in a separate window',hint:'Keep your campaign visible while you adjust settings.'},
  {tab:'interface',section:'Toolbar',key:'navButtons',label:'Back and forward buttons'},
  {tab:'interface',section:'Toolbar',key:'sidekickButton',label:'Sidekick button',hint:'Sidekick stays in the Tools menu when this is off.'},
  {tab:'interface',section:'Toolbar',key:'shortcutHints',label:'Show shortcuts in menus'},
  {tab:'interface',section:'Notes sidebar',key:'showPinned',label:'Pinned notes'},
  {tab:'interface',section:'Notes sidebar',key:'showAssets',label:'Show Assets',hint:'Includes saved encounters and shops.'},
  {tab:'interface',section:'Notes sidebar',key:'showLibrary',label:'Show Library',hint:'Includes the Compendium and Rules Glossary.'},
  {tab:'interface',section:'Notes sidebar',key:'showCounts',label:'Number of notes in each group'},
  {tab:'interface',section:'Dashboard',key:'partyView',label:'Show players as',hint:'You can also switch with the buttons beside Add a party member on the Dashboard.',choices:[['cards','Cards'],['list','List']]},
  {tab:'interface',section:'Motion',key:'reduceMotion',label:'Reduce motion',hint:'Turn off fades and slides.'},

  {tab:'core:initiative',section:'Tracker',key:'fightRows',label:'Initiative list size',choices:[['small','Small'],['normal','Normal'],['large','Large']]},
  {tab:'core:initiative',section:'Tracker',key:'fightBudget',label:'Show encounter difficulty',hint:'Display the difficulty and total experience points (XP) above the initiative list.'},
  {tab:'core:initiative',section:'Tracker',key:'bloodied',label:'Highlight low hit points',hint:'Hit points appear in red at half the maximum or less.'},
  {tab:'core:initiative',section:'Turns',key:'skipFallen',label:'Skip creatures with no hit points',hint:'Creatures with 0 hit points lose their turn. Player characters still take theirs.'},
  {tab:'core:initiative',section:'Turns',store:'world',key:'initiativeTogether',label:'Share initiative for identical creatures',hint:'Roll once for all creatures of the same kind. For example, four wolves would act on the same turn number.'},

  {tab:'core:creatures',key:'creatureFollow',label:'Follow initiative turns',hint:'Show the current creature’s stat block. During a player’s turn, show the next creature.'},
  {tab:'core:creatures',also:['core:compendium'],key:'creatureSort',label:'Sort creatures by',choices:[['name','Name'],['cr','Challenge rating (CR)']]},
  {tab:'core:creatures',also:['core:compendium','core:spells','core:items'],key:'listRows',label:'Initial results',hint:'Choose how many entries appear before you select More results.'},
  {tab:'core:creatures',also:['core:statblocks','core:compendium'],section:'Stat blocks',key:'statText',label:'Text size',unit:'%'},
  {tab:'core:creatures',also:['core:statblocks','core:compendium'],section:'Stat blocks',key:'statTabs',label:'Separate actions and traits into tabs',hint:'Turn this off to see the full stat block at once.'},

  {tab:'core:vtt',section:'Map',store:'table',key:'rail',label:'Show the left toolbar',hint:'You can always right-click the map or press Q to open the tool wheel.'},
  {tab:'core:vtt',also:['core:cartography','core:timeline','core:webs','core:boards'],section:'Zoom',store:'table',key:'zoomSpeed',label:'Mouse wheel zoom speed',hint:'Applies to battle maps, world maps, boards, webs and the timeline.',unit:'%'},
  {tab:'core:vtt',section:'Map',store:'table',key:'turnBar',label:'Show turn order during combat'},
  {tab:'core:vtt',section:'Fog',store:'table',key:'shade',label:'Fog opacity on your map',hint:'Higher values make hidden areas darker. Players always see solid black.',unit:'%'},
  {tab:'core:vtt',section:'Notes',store:'table',key:'noteNumbers',label:'Number the note markers',hint:'Useful for matching notes to numbered rooms.'},
  {tab:'core:vtt',section:'Scenery',store:'table',key:'skyHere',label:'Show weather on your map',hint:'Weather effects remain visible on the player display.'},
  {tab:'core:vtt',also:['core:cartography'],section:'Scenery',store:'table',key:'moveHere',label:'Play moving maps on your screen',hint:'Turn this off if a video map slows your computer. It keeps playing on the player display.'},

  {tab:'core:dice',key:'diceSet',label:'Dice to show',many:true,choices:[['4','d4'],['6','d6'],['8','d8'],['10','d10'],['12','d12'],['20','d20'],['100','d100']]},
  {tab:'core:dice',key:'diceEdge',label:'Advantage and disadvantage buttons'},
  {tab:'core:dice',section:'Log',key:'diceWorking',label:'Show individual dice results',hint:'Turn this off to display only the roll and its total.'},
  {tab:'core:dice',section:'Log',key:'diceNaturals',label:'Highlight natural 20s and 1s',hint:'Highlight these results before any bonuses or penalties are applied.'},
  {tab:'core:dice',section:'Log',key:'diceLog',label:'Rolls to keep in the log'},
  {tab:'core:soundbar',section:'Volume levelling',key:'levelMusic',label:'Match background volume',hint:'Reduce volume differences between songs.'},
  {tab:'core:soundbar',section:'Volume levelling',key:'levelAmbience',label:'Match ambient track volume',hint:'Leave this off to preserve the original volume of quieter tracks.'},
  {tab:'core:soundbar',section:'Volume levelling',key:'soundTarget',label:'Target volume',hint:'LUFS measures perceived loudness. Lower values make playback quieter.',unit:' LUFS'},
  {tab:'core:soundbar',section:'Volume levelling',key:'soundEven',label:'Reduce volume changes within tracks',hint:'Bring loud and quiet passages closer in volume when volume levelling is enabled.'},
  {tab:'core:soundbar',section:'Song lists',key:'soundParts',label:'Show on every song',hint:'Right-clicking a song always has loop.',many:true,choices:[['loop','Loop'],['volume','Volume'],['length','Length']]},
  {tab:'core:soundbar',section:'Playback',key:'oneBackground',label:'Play one song at a time',hint:'Starting a song fades out the previous one. Ambient sounds can still play together.'},
  {tab:'core:soundbar',section:'Playback',key:'fadeSeconds',label:'Fade between tracks',unit:' s'},
  {tab:'core:travel',section:'Pace',key:'travelPace',label:'Default travel pace',hint:'Applies each time you open Travel.',choices:[['Slow','Slow'],['Normal','Normal'],['Fast','Fast']]},
  {tab:'core:travel',section:'Pace',key:'travelHours',label:'Hours travelled in a day',unit:' h'},
  {tab:'core:travel',section:'Pace',key:'travelUnit',label:'Distance unit',choices:[['mi','Miles'],['km','Kilometres']]},
  {tab:'core:travel',section:'Panel',key:'travelParts',label:'Show in Travel',many:true,choices:[['weather','Weather'],['rest','Long rest'],['map','Cartography button'],['calendar','Calendar']]},
  {tab:'core:travel',section:'Panel',key:'restChance',label:'Chance a long rest is interrupted',unit:'%'},

  {tab:'core:timer',key:'timerButtons',label:'Time buttons',hint:'Type 5 for five minutes, 2:30 or 45s. A named button shows its name, such as Turn or Break.'},
  {tab:'core:timer',key:'timerStep',label:'Minus and plus buttons change the time by',choices:[['10','10s'],['30','30s'],['60','1m'],['300','5m']]},
  {tab:'core:timer',section:'Display',key:'timerBar',label:'Show a progress bar'},
  {tab:'core:timer',section:'Display',key:'timerWarn',label:'Highlight the last seconds',hint:'The time changes colour when this many seconds are left. Set it to 0 to turn this off.',unit:' s'},
  {tab:'core:timer',section:'When time runs out',key:'timerEnd',label:'At zero',hint:'Count past zero shows how far over time you are.',choices:[['stop','Stop'],['over','Count past zero'],['repeat','Start again']]},
  {tab:'core:timer',section:'When time runs out',key:'timerSound',label:'Play a sound',choices:[['off','No sound'],['chime','Chime'],['bell','Bell'],['drum','Drum'],['horn','Horn']]},
  {tab:'core:timer',section:'When time runs out',key:'timerVolume',label:'Sound volume',unit:'%'},
  {tab:'core:timer',section:'When time runs out',key:'timerMessage',label:'Show a message',hint:'It appears on any page, so you see it away from the Dashboard.'},

  {tab:'core:currency',key:'purseSplit',label:'Split the total between players'},
  {tab:'core:currency',store:'purse',key:'electrum',label:'Include electrum in payouts',hint:'Applies only to the standard D&D currency.'},
  {tab:'core:currency',key:'purseAsk',label:'Ask before clearing the coins'},

  {tab:'core:threads',key:'threadKinds',label:'Thread types to display',hint:'Search includes all thread types, even those hidden here.',many:true,choices:[['Thread','Your threads'],['Quest','Quests'],['Promise','Promises'],['Loose end','Loose ends'],['Task','Tasks'],['Objective','Objectives'],['Event','Events']]},
  {tab:'core:threads',key:'threadRows',label:'Visible threads per type',hint:'Select Show more to see the remaining threads.'},

  {tab:'core:encounters',key:'encounterParty',label:'Include the party in new encounters',hint:'Turn this off to enter player levels manually.'},
  {tab:'core:encounters',key:'encounterSort',label:'Sort creatures by',choices:[['name','Name'],['cr','Challenge rating (CR)']]},
  {tab:'core:encounters',key:'encounterRows',label:'Creatures per page'},

  {tab:'core:shops',section:'New shops',key:'shopTrade',label:'Default shop type',choices:['General goods','Armoury','Herbalist','Supplies','Outfitter','Curios'].map(k=>[k,k])},
  {tab:'core:shops',section:'New shops',key:'shopLines',label:'Number of stock entries',hint:'Choose how many items to generate for a new shop.'},
  {tab:'core:shops',section:'New shops',key:'shopPercent',label:'Base price',hint:'Set this to 100% to use the listed price. At 150%, a 10 gold item costs 15 gold.',unit:'%'},
  {tab:'core:shops',section:'New shops',key:'shopVariation',label:'Random price variation',hint:'Each item’s price can increase or decrease by up to this percentage.',unit:'%'},

  {tab:'core:templates',key:'templatesMine',label:'Show my templates first'},

  {tab:'core:timeline',key:'timelineView',label:'Default view',choices:[['chronicle','Chronicle'],['line','Line'],['years','Years'],['months','Months'],['days','Days']]},

  {tab:'core:webs',key:'websTab',label:'Default view',choices:[['all','Everything'],['relations','Relation tree'],['family','Family trees'],['factions','Diplomacy'],['hierarchy','Hierarchy']]},
  {tab:'core:webs',key:'webNames',label:'Name size in the Everything view',unit:' px'},

  {tab:'core:boards',key:'boardSnap',label:'Align cards to the grid',hint:'Hold Alt while dragging a card to temporarily reverse this setting.'},
  {tab:'core:boards',key:'boardGrid',label:'Grid spacing',unit:' px'},

  {tab:'core:compendium',key:'compendiumOpen',label:'Default view',choices:[['Creatures','Creatures'],['Items','Items'],['Spells','Spells'],['Conditions','Conditions']]},

  {tab:'core:compendium',also:['core:creatures','core:encounters','core:spells','core:items','core:rules'],section:'Library',key:'starterNote',label:'Show a notice when using the free rules',hint:'The notice includes an option to choose your own compendium.'},
  {tab:'core:rules',key:'rulesOpen',label:'Default view',choices:[['All','All'],['Rules','Rules'],['Conditions','Conditions'],['Spells','Spells']]},
  {tab:'core:rules',key:'rulesText',label:'Show the first lines of each entry'},

  {tab:'core:tables',key:'tablesOpen',label:'Default view',choices:[['All','All'],['Campaign','Campaign'],['Pinned','Pinned'],['Edited','Edited']]},

  {tab:'core:previews',key:'previewDelay',label:'Preview delay',hint:'Choose how long to wait before a preview appears. 1,000 milliseconds equals one second.',unit:' ms'},
  {tab:'core:previews',key:'previewImage',label:'Show note image'},
  {tab:'core:previews',key:'previewText',label:'Show note summary'},
  {tab:'core:previews',key:'previewFacts',label:'Number of facts to display'},

  {tab:'core:history',key:'historyTab',label:'Default view',choices:[['Recently edited','Recently edited'],['Visited','Visited'],['Recovery','Recovery']]}
];
/** Every option on a page. */
export const optionsOn=(tab:string)=>OPTIONS.filter(o=>o.tab===tab||o.also?.includes(tab));

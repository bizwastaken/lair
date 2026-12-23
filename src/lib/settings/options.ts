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
  {tab:'interface',section:'Notes sidebar',key:'showAssets',label:'Assets',hint:'Your saved encounters and shops.'},
  {tab:'interface',section:'Notes sidebar',key:'showLibrary',label:'Library',hint:'Compendium and rules glossary.'},
  {tab:'interface',section:'Notes sidebar',key:'showCounts',label:'Number of notes in each group'},
  {tab:'interface',section:'Motion',key:'reduceMotion',label:'Reduce motion',hint:'Turn off fades and slides.'},

  {tab:'core:initiative',section:'Tracker',key:'fightRows',label:'Size of the list',choices:[['small','Small'],['normal','Normal'],['large','Large']]},
  {tab:'core:initiative',section:'Tracker',key:'fightBudget',label:'Show how hard the fight is',hint:'The difficulty and XP above the list.'},
  {tab:'core:initiative',section:'Tracker',key:'bloodied',label:'Turn hit points red at half',hint:'A quick way to see who is bloodied.'},
  {tab:'core:initiative',section:'Turns',key:'skipFallen',label:'Skip fallen creatures',hint:'Creatures at 0 HP lose their turn. Players at 0 HP still get theirs.'},
  {tab:'core:initiative',section:'Turns',store:'world',key:'initiativeTogether',label:'Creatures of a kind share one roll',hint:'Four wolves act on the same number.'},

  {tab:'core:creatures',key:'creatureFollow',label:'Follow the fight',hint:'Show the stat block of whoever’s turn it is.'},
  {tab:'core:creatures',also:['core:compendium'],key:'creatureSort',label:'Sort creatures by',choices:[['name','Name'],['cr','Challenge']]},
  {tab:'core:creatures',also:['core:compendium'],key:'listRows',label:'Results shown at first'},
  {tab:'core:creatures',also:['core:statblocks','core:compendium'],section:'Stat blocks',key:'statText',label:'Text size',unit:'%'},
  {tab:'core:creatures',also:['core:statblocks','core:compendium'],section:'Stat blocks',key:'statTabs',label:'Put actions and traits on tabs',hint:'Off shows the whole stat block at once.'},

  {tab:'core:vtt',section:'Map',store:'table',key:'rail',label:'Tool bar on the left',hint:'Right-click or Q opens the wheel either way.'},
  {tab:'core:vtt',section:'Map',store:'table',key:'names',label:'Always show tool names'},
  {tab:'core:vtt',also:['core:cartography','core:timeline','core:webs','core:boards'],section:'Zoom',store:'table',key:'zoomSpeed',label:'Zoom speed',hint:'For the mouse wheel, on battlemaps, world maps, boards, webs and the timeline.',unit:'%'},
  {tab:'core:vtt',section:'Map',store:'table',key:'ruler',label:'Measuring shows',choices:[['both','Squares and distance'],['distance','Distance']]},
  {tab:'core:vtt',section:'Map',store:'table',key:'turnBar',label:'Turn bar during a fight'},
  {tab:'core:vtt',section:'Fog',store:'table',key:'shade',label:'Fog on your map',hint:'The TV always shows solid black.',unit:'%'},
  {tab:'core:vtt',section:'Fog',store:'table',key:'stripes',label:'Stripes in the fog'},
  {tab:'core:vtt',section:'Notes',store:'table',key:'noteSize',label:'Size of note markers',unit:'%'},
  {tab:'core:vtt',section:'Notes',store:'table',key:'noteNumbers',label:'Numbers on note markers'},
  {tab:'core:vtt',section:'Scenery',store:'table',key:'skyHere',label:'Weather on your map too',hint:'The TV always has it.'},
  {tab:'core:vtt',section:'Scenery',store:'table',key:'haze',label:'Blur behind the map'},
  {tab:'core:vtt',section:'Scenery',store:'table',key:'dots',label:'Dots over the scenery'},

  {tab:'core:dice',key:'diceSet',label:'Dice to show',many:true,choices:[['4','d4'],['6','d6'],['8','d8'],['10','d10'],['12','d12'],['20','d20'],['100','d100']]},
  {tab:'core:dice',key:'diceEdge',label:'Advantage and disadvantage buttons'},
  {tab:'core:dice',section:'Log',key:'diceWorking',label:'Show each die',hint:'Off shows only the roll and its total.'},
  {tab:'core:dice',section:'Log',key:'diceNaturals',label:'Colour natural 20s and 1s'},
  {tab:'core:dice',section:'Log',key:'diceLog',label:'Rolls to keep in the log'},
  {tab:'core:soundbar',section:'Volume levelling',key:'levelMusic',label:'Level background music',hint:'Songs from different sources all play at the same loudness.'},
  {tab:'core:soundbar',section:'Volume levelling',key:'levelAmbience',label:'Level ambience',hint:'Off to begin with, so quiet ambience stays quiet.'},
  {tab:'core:soundbar',section:'Volume levelling',key:'soundTarget',label:'Loudness to aim for',hint:'Lower is quieter.',unit:' LUFS'},
  {tab:'core:soundbar',section:'Volume levelling',key:'soundEven',label:'Even out loud and quiet parts',hint:'Also brings the peaks and quiet stretches inside each levelled song closer together.'},
  {tab:'core:soundbar',section:'Playback',key:'oneBackground',label:'One background song at a time',hint:'A new song fades out the old one. Ambience always layers.'},
  {tab:'core:soundbar',section:'Playback',key:'fadeSeconds',label:'Fade between tracks',unit:' s'},
  {tab:'core:travel',section:'Pace',key:'travelPace',label:'Usual pace',hint:'Travel starts here each time it opens.',choices:[['Slow','Slow'],['Normal','Normal'],['Fast','Fast']]},
  {tab:'core:travel',section:'Pace',key:'travelHours',label:'Hours travelled in a day',unit:' h'},
  {tab:'core:travel',section:'Pace',key:'travelUnit',label:'Distances in',choices:[['mi','Miles'],['km','Kilometres']]},
  {tab:'core:travel',section:'Panel',key:'travelParts',label:'Show in Travel',many:true,choices:[['weather','Weather'],['rest','Long rest'],['map','Cartography button'],['calendar','Calendar']]},
  {tab:'core:travel',section:'Panel',key:'restChance',label:'Chance a long rest is interrupted',unit:'%'},

  {tab:'core:currency',key:'purseSplit',label:'Split the total between players'},
  {tab:'core:currency',store:'purse',key:'electrum',label:'Pay out in electrum too',hint:'For the standard D&D coins.'},
  {tab:'core:currency',key:'purseAsk',label:'Ask before clearing the coins'},

  {tab:'core:threads',key:'threadKinds',label:'Kinds to list',hint:'Searching still finds the rest.',many:true,choices:[['Thread','Your threads'],['Quest','Quests'],['Promise','Promises'],['Loose end','Loose ends'],['Task','Tasks'],['Objective','Objectives'],['Event','Events']]},
  {tab:'core:threads',key:'threadRows',label:'Threads of each kind before “Show more”'},

  {tab:'core:encounters',key:'encounterParty',label:'Start with the campaign’s party',hint:'Off starts a new encounter with levels you type.'},
  {tab:'core:encounters',key:'encounterSort',label:'Sort creatures by',choices:[['name','Name'],['cr','Challenge']]},
  {tab:'core:encounters',key:'encounterRows',label:'Creatures on a page'},

  {tab:'core:shops',section:'New shops',key:'shopTrade',label:'Usual trade',choices:['General goods','Armoury','Herbalist','Supplies','Outfitter','Curios'].map(k=>[k,k])},
  {tab:'core:shops',section:'New shops',key:'shopLines',label:'Lines of stock to roll'},
  {tab:'core:shops',section:'New shops',key:'shopPercent',label:'Prices against the book',unit:'%'},
  {tab:'core:shops',section:'New shops',key:'shopVariation',label:'How far prices wander',hint:'Each item is rolled up to this much dearer or cheaper.',unit:'%'},

  {tab:'core:templates',key:'templatesMine',label:'Open on your own templates'},

  {tab:'core:notepad',key:'notepadParts',label:'Show on the Notepad',hint:'Hiding a part keeps what you wrote in it.',many:true,choices:[['prompts','Prompts'],['tasks','To-Do'],['events','Random events'],['goals','Personal goals'],['time','Timeframes'],['scratch','Idea pad']]},

  {tab:'core:timeline',key:'timelineView',label:'Opens on',choices:[['chronicle','Chronicle'],['line','Line'],['years','Years'],['months','Months'],['days','Days']]},

  {tab:'core:webs',key:'websTab',label:'Opens on',choices:[['all','Everything'],['relations','Relation tree'],['family','Family trees'],['factions','Diplomacy'],['hierarchy','Hierarchy']]},
  {tab:'core:webs',key:'webNames',label:'Size of names in Everything',unit:' px'},

  {tab:'core:boards',key:'boardSnap',label:'Snap cards to the grid',hint:'Hold Alt while dragging to do the opposite.'},
  {tab:'core:boards',key:'boardGrid',label:'Grid step',unit:' px'},

  {tab:'core:compendium',key:'compendiumOpen',label:'Opens on',choices:[['Creatures','Creatures'],['Items','Items'],['Spells','Spells'],['Conditions','Conditions']]},

  {tab:'core:compendium',also:['core:creatures','core:encounters','core:rules'],section:'Library',key:'starterNote',label:'Say when the free rules are in use',hint:'Shows a short note with a button for choosing your own compendium.'},
  {tab:'core:rules',key:'rulesOpen',label:'Opens on',choices:[['All','All'],['Rules','Rules'],['Conditions','Conditions'],['Spells','Spells']]},
  {tab:'core:rules',key:'rulesText',label:'Show the first lines of each entry'},

  {tab:'core:tables',key:'tablesOpen',label:'Opens on',choices:[['All','All'],['Campaign','Campaign'],['Pinned','Pinned'],['Edited','Edited']]},

  {tab:'core:previews',key:'previewDelay',label:'Wait before showing a preview',unit:' ms'},
  {tab:'core:previews',key:'previewImage',label:'Show the picture'},
  {tab:'core:previews',key:'previewText',label:'Show the summary'},
  {tab:'core:previews',key:'previewFacts',label:'Facts to show'},

  {tab:'core:history',key:'historyTab',label:'Opens on',choices:[['Recently edited','Recently edited'],['Visited','Visited'],['Recovery','Recovery']]}
];
/** Every option on a page. */
export const optionsOn=(tab:string)=>OPTIONS.filter(o=>o.tab===tab||o.also?.includes(tab));

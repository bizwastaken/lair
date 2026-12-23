// Guided templates. A prompt is written `%%? question %%` under a heading:
// Obsidian and Lair's reader both hide %% comments, and the guided editor
// shows the prompt as italic placeholder text until the section is written.

import { SESSION_BODY } from './seed.ts';
import { kindHelp } from './kindHelp.ts';
import type { Field } from './types';

export interface Template {
  id: string;
  name: string;
  typeId: string;
  subtype?: string;
  description: string;
  body: string;
  /** Saved by the user from one of their pages. */
  custom?: boolean;
  /** Infobox definitions only. Each new page gets its own editable copy. */
  fields?: Field[];
  icon?: string;
}

export const PROMPT = /^%%\?\s*([\s\S]*?)\s*%%\s*$/;

const g = (sections: [string, string][]) => sections.map(([h, p]) => `## ${h}\n%%? ${p} %%\n\n`).join('');

const text = (key: string, label: string): Field => ({ key, label, kind: 'text' });
const links = (key: string, label: string, ref?: string): Field => ({ key, label, kind: 'links', ref });
const choice = (key: string, label: string, options: string[]): Field => ({ key, label, kind: 'select', options });
const rarity = choice('rarity', 'Rarity', ['Common', 'Uncommon', 'Rare', 'Unique']);
const risk = choice('danger', 'Danger', ['Safe', 'Low', 'Moderate', 'High', 'Extreme']);

// Each quick card is also available in the full, customisable gallery.
function card(typeId:string, subtype:string, icon:string, fields:Field[], sections:[string,string][]):Template {
  const name=subtype || 'Species';
  return {
    id:'card-'+typeId+'-'+name.toLowerCase().replaceAll(' ','-'), typeId, name,
    subtype:subtype || undefined, icon, fields, body:g(sections),
    description:(sections.find(([h])=>h!=='At the Table')??sections[0])[1],
  };
}

// Adapted from the full Player template in TheBadDM's Campaign vault. The hooks
// sit in a secret callout so player view leaves them out.
const partyMember:Template={
  id:'card-character-party-member', name:'Party member', typeId:'character', subtype:'Party member', icon:'shield',
  description:'A full character note: table reminders, personality, private hooks, goals, ties and backstory.',
  fields:[text('played_by','Played by'),text('calling','Calling'),{key:'fc-date',label:'Birthday',kind:'gamedate'},links('bonds','Bonds','character')],
  body:g([
    ['At the Table','What do you need to remember during play? Include a spell or ability they forget.'],
  ])+'- **Looks like:** \n- **Plays like:** \n- **Remind them about:** \n\n'+g([
    ['Appearance','What do other people notice first?'],
  ])+'- **Build:** \n- **Features:** \n- **Clothes:** \n\n'+g([
    ['Personality','What drives them? Take this from their sheet or Session Zero.'],
  ])+'- **Ideal:** \n- **Bond:** \n- **Flaw:** \n\n'+g([
    ['Hooks for the DM','Who do they love, who do they hate, and which question from their past is still open?'],
  ])+'> [!secret] Hooks\n> - **Loves:** \n> - **Hates:** \n> - **Wants to know:** \n\n'+g([
    ['Faith','Who or what do they believe in, and why?'],
    ['Goals','What does the player want for this character? Tick a goal when it is met.'],
  ])+'**Short-term**\n\n- [ ] \n\n**Long-term**\n\n- [ ] \n\n'+g([
    ['Connections','Which people, places and factions are they tied to? Who can call on them for a favour?'],
  ])+'| Who | Tie | Notes |\n| --- | --- | --- |\n| | | |\n\n'+g([
    ['Unfinished Business','Which choice could come back to haunt them?'],
    ['Backstory','What was their life before the campaign? Add a heading for each new chapter.'],
  ])+[
    ['Birth','Where were they born, and to whom?'],
    ['Childhood','Who raised them, and what did they learn early?'],
    ['Chapter 1','What set them on the road to the party?'],
  ].map(([h,p])=>`### ${h}\n%%? ${p} %%\n\n`).join(''),
};

const cardTemplates:Template[]=[
  partyMember,
  card('character','Merchant','store',[text('trade','Trade'),links('shop','Shop','location')],[
    ['Stock','What brings people to this merchant?'],['Bargaining','What would they accept in place of coin?'],['Local news','What have they heard from travellers?']]),
  card('character','Patron','coins',[text('offer','Offer'),links('work','Commissions','quest')],[
    ['Request','What do they need the party to do?'],['Terms','What can they promise in return?'],['Motive','Why are they asking outsiders?']]),
  card('character','Ally','heart',[text('offers','Can help with')],[
    ['At the Table','How do they look and sound?'],['Help','What can the party ask of them?'],['Limits','What would they refuse to do?']]),
  card('character','Companion','users',[text('calling','Calling')],[
    ['At the Table','How do they look and sound?'],['In a fight','What do they do on their turn?'],['Reason','Why do they travel with the party, and what would make them leave?']]),
  card('character','Hireling','hand',[text('wage','Wage')],[
    ['At the Table','How do they look and sound?'],['Work','What are they paid to do?'],['Limits','What was not part of the deal?']]),
  card('character','Henchman','skull',[links('serves','Serves','character')],[
    ['At the Table','How do they look and sound?'],['Orders','What have they been told to do?'],['Breaking point','What would make them run, talk or switch sides?']]),
  card('character','Rival','swords',[text('contest','Competing for')],[
    ['At the Table','How do they look and sound?'],['Contest','What do they want that the party wants too?'],['Next move','What do they do if the party is slow?']]),
  card('character','Ruler','crown',[links('rules','Rules over','location')],[
    ['At the Table','How do they look and sound?'],['Rule','What do their people say about them?'],['Pressure','Who or what threatens their position?']]),
  card('character','Noble','gem',[text('title','Title')],[
    ['At the Table','How do they look and sound?'],['Influence','What can they arrange with a word?'],['Scandal','What would they pay to keep quiet?']]),
  card('character','Official','scale',[text('office','Office')],[
    ['At the Table','How do they look and sound?'],['Authority','What needs their permission?'],['Way around','What makes them bend the rules?']]),
  card('character','Innkeeper','beer',[links('inn','Inn','location')],[
    ['At the Table','How do they look and sound?'],['The house','What do a bed and a meal cost?'],['Overheard','What have they heard this week?']]),
  card('character','Artisan','hammer',[text('craft','Craft')],[
    ['At the Table','How do they look and sound?'],['Work','What can they make or mend, and how long does it take?'],['Materials','What are they short of?']]),
  card('character','Guard','shield',[text('post','Post')],[
    ['At the Table','How do they look and sound?'],['Orders','Who are they watching for?'],['Off duty','What gets them talking?']]),
  card('character','Soldier','sword',[text('rank','Rank')],[
    ['At the Table','How do they look and sound?'],['Orders','Who do they answer to, and where are they headed?'],['Doubt','Which order would they not follow?']]),
  card('character','Priest','church',[text('office','Office')],[
    ['At the Table','How do they look and sound?'],['Services','What can they offer, and what do they ask for it?'],['Belief','Where do they and their faith disagree?']]),
  card('character','Scholar','book-open',[text('field','Field')],[
    ['At the Table','How do they look and sound?'],['Knowledge','What can they answer?'],['Obsession','What are they trying to find out?']]),
  card('character','Criminal','lock',[text('trade','Trade')],[
    ['At the Table','How do they look and sound?'],['Business','What do they deal in, and who protects them?'],['Leverage','Who is after them?']]),
  card('character','Spy','eye',[text('cover','Cover')],[
    ['At the Table','How do they look and sound in their cover?'],['Employer','Who do they really work for?'],['Slip','What could give them away?']]),
  card('character','Guide','compass',[text('knows','Knows the way through')],[
    ['At the Table','How do they look and sound?'],['Route','Where will they take the party, and for how much?'],['Refusal','Where will they not go?']]),
  card('character','Sailor','ship',[text('ship','Ship')],[
    ['At the Table','How do they look and sound?'],['Voyage','Where are they bound next?'],['Cargo','What are they carrying?']]),
  card('character','Performer','music',[text('act','Act')],[
    ['At the Table','How do they look and sound?'],['Show','What do people come to see?'],['Travels','Where were they last, and what did they see there?']]),
  card('character','Deity','sparkles',[text('domains','Domains'),text('symbol','Symbol')],[
    ['Presence','How do they appear or make themselves known?'],['Worship','What do they ask of followers?'],['Favour','What earns their help or their anger?']]),
  card('character','Hero','star',[text('calling','Calling'),links('allies','Allies','character')],[
    ['First impression','What do people recognise this hero for?'],['Vow','Who are they sworn to protect?'],['Dilemma','What might make them break that promise?']]),
  card('character','Mage','wand',[text('tradition','Arcane tradition'),links('spells','Spells','item')],[
    ['Magic','How does their magic look and sound?'],['Research','What question drives their work?'],['Price','What would they trade for an answer?']]),
  card('event','Quest','map',[links('quests','Related quests','quest'),links('actors','Participants','character')],[
    ['Turning point','What happened on this leg of the quest?'],['Outcome','How did it change the objective?'],['Leads','What can the party pursue next?']]),
  card('event','Battle','swords',[links('sides','Combatants','faction'),text('outcome','Outcome')],[
    ['Stakes','What were the opposing sides fighting over?'],['Turning point','What decided the battle?'],['Aftermath','Who holds the field and what was lost?']]),
  card('event','Prophecy','eye',[links('seer','Seers','character'),text('omen','Omen')],[
    ['Words','What exactly was foretold?'],['Interpretations','Who believes it and where do they disagree?'],['Fulfilment','What signs would confirm or avert it?']]),
  card('event','Coronation','crown',[links('ruler','Crowned ruler','character'),links('claimants','Rivals','character')],[
    ['Succession','What gives the new ruler a claim?'],['Ceremony','Who confers authority and how?'],['Allegiances','Who refuses to swear an oath?']]),
  card('faction','Guild','shield',[text('trade','Trade'),text('dues','Dues')],[
    ['Charter','What trade or privilege does the guild control?'],['Membership','How does an apprentice earn a place?'],['Contracts','What work can the guild offer?']]),
  card('faction','Order','shield',[text('oath','Oath'),text('rank','Ranks')],[
    ['Mission','What duty binds the order?'],['Initiation','What trial earns admission?'],['Discipline','What happens when an oath is broken?']]),
  card('faction','Cult','eye',[links('patron','Patron'),text('sign','Recognisable sign')],[
    ['Belief','What promise attracts followers?'],['Rituals','What traces do their gatherings leave?'],['Design','What are the inner circle preparing?']]),
  card('faction','Noble House','crown',[text('motto','House words'),links('heirs','Heirs','character')],[
    ['Heraldry','What identifies a member of this house?'],['Inheritance','Who stands to inherit and who disputes it?'],['Rivalries','Which alliance keeps the house in power?']]),
  card('faction','Tribe','flag',[links('territory','Territories','location'),text('council','Leadership')],[
    ['Community','What brings the community together?'],['Traditions','What customs should visitors understand?'],['Neighbours','Who shares land or resources with them?']]),
  card('item','Weapon','sword',[text('damage','Damage'),text('reach','Reach or range'),text('mastery','Mastery')],[
    ['Appearance','What makes this weapon recognisable?'],['In combat','What properties, limits or effects matter when used?']]),
  card('item','Armor','shield',[text('ac','Armor class'),text('weight','Weight'),text('requirements','Requirements')],[
    ['Construction','What material and markings distinguish the armor?'],['Protection','How does it affect defence, movement or stealth?']]),
  card('item','Artifact','gem',[links('creator','Creators'),text('charges','Charges')],[
    ['Origin','Who made the artifact and why?'],['Powers','What unlocks its abilities?'],['Cost','What danger follows its use?']]),
  card('item','Potion','flask-conical',[links('ingredients','Ingredients'),text('duration','Duration'),text('dose','Dose')],[
    ['Identification','What does the potion look, smell and taste like?'],['Effect','What happens when someone drinks it?'],['Brewing','How is it prepared and what can go wrong?']]),
  card('item','Spell','sparkles',[text('level','Level'),text('school','School'),text('casting_time','Casting time'),text('range','Range'),text('components','Components'),text('duration','Duration')],[
    ['Effect','What happens to the target or area?'],['Resolution','What roll, save or limit applies?'],['Higher levels','How does the effect scale?']]),
  card('location','Village','house',[text('livelihood','Livelihood'),links('locals','Contacts','character')],[
    ['First impressions','What do the locals make here?'],['Neighbours','Whose hospitality can be trusted?'],['Bad news','What has stopped arriving from town?'],
  ]),
  card('location','Port','ship',[text('exports','Exports'),links('locals','Contacts','character')],[
    ['Approach','What makes the harbour tricky to enter?'],['On the docks','Which ship just made port?'],['Passage','Who offers passage and what is the fare?'],
  ]),
  card('location','Outpost','flag',[text('garrison','Garrison'),links('locals','Contacts','character')],[
    ['Watch','What is the guard looking for?'],['Supply lines','Who was due yesterday?'],['Orders','Who should be turned away?'],
  ]),
  card('location','District','house',[text('reputation','Reputation'),links('locals','Contacts','character')],[
    ['Streets','How do you know you have crossed the boundary?'],['Local power','Who protects these streets?'],['After dark','What changes when the lamps go out?'],
  ]),
  card('location','Tavern','beer',[text('house_special','House special'),links('locals','Contacts','character')],[
    ['At the door','What draws the party inside?'],['Menu and rooms','What does a meal or a bed cost?'],['Overheard','Who knows more than they admit?'],
  ]),
  card('location','Temple','church',[text('deity','Deity'),links('locals','Contacts','character')],[
    ['Sanctuary','Which symbols stand out?'],['Observances','What must a visitor do before entering?'],['Blessings','Which services can a priest offer?'],
  ]),
  card('location','Fortress','castle',[text('defences','Defences'),links('locals','Contacts','character')],[
    ['Approach','Who guards the gate?'],['Weak points','Where could someone slip inside?'],['Command','Whose orders are followed here?'],
  ]),
  card('location','Ruins','castle',[text('former_purpose','Former purpose'),links('locals','Contacts','character')],[
    ['Remains','What survived the collapse?'],['Clues','What reveals the fate of this place?'],['Underneath','What is still sealed away?'],
  ]),
  card('location','Cave','mountain',[text('depth','Depth'),links('locals','Contacts','character')],[
    ['Entrance','How can the opening be found?'],['Passages','Where are the choke points?'],['Signs of life','What left the tracks here?'],
  ]),
  card('location','Forest','trees',[text('terrain','Terrain'),links('locals','Contacts','character')],[
    ['Canopy','What is visible under the trees?'],['Trails','Where does the safe path end?'],['Encounters','Who knows this forest best?'],
  ]),
  card('location','Mountain','mountain',[text('elevation','Elevation'),links('locals','Contacts','character')],[
    ['Ascent','Which route is open this season?'],['Shelter','Where is the last safe camp?'],['Summit','What can be seen from the top?'],
  ]),
  card('location','Island','ship',[text('nearest_port','Nearest port'),links('locals','Contacts','character')],[
    ['Landfall','Where can a boat safely land?'],['Interior','What lies beyond the shore?'],['Departure','What could strand the party here?'],
  ]),
  card('location','River','route',[text('current','Current'),links('locals','Contacts','character')],[
    ['Course','Where does the river begin and end?'],['Crossings','Who controls the nearest bridge?'],['Hazards','Where does the current turn dangerous?'],
  ]),
  card('location','Road','signpost',[text('travel_time','Travel time'),links('locals','Contacts','character')],[
    ['Endpoints','Which places does this road join?'],['Waystations','Where can travellers rest?'],['Trouble','What delayed the last caravan?'],
  ]),
  card('location','World','globe',[links('continents','Continents','location'),links('planes','Planes','location')],[
    ['Horizon','What do travellers see in the sky that marks this world as different?'],['Peoples','Who has crossed the seas to meet one another?'],['Mystery','What lies beyond the known maps?']]),
  card('location','Empire','crown',[links('ruler','Sovereign','character'),links('capital','Capital','location')],[
    ['Reach','How far does an imperial decree travel?'],['Tribute','What must each province supply?'],['Dissent','Who could bring the provinces together in revolt?']]),
  card('location','Duchy','shield',[links('ruler','Ruler','character'),links('liege','Liege','character')],[
    ['Holdings','What gives the ruling family its wealth?'],['Obligations','What does the crown demand?'],['Succession','Who disputes the heir’s claim?']]),
  card('location','Continent','map',[links('realms','Realms','location'),links('seas','Seas','location')],[
    ['Geography','Which natural barriers divide the land?'],['Crossings','How do people travel between coasts?'],['Frontier','Where do reliable maps end?']]),
  card('location','Province','flag',[links('realm','Realm','location'),links('ruler','Governor','character')],[
    ['Borders','Where do customs and laws change?'],['Trade','What leaves the province in caravans?'],['Tensions','Which local tradition conflicts with the capital?']]),
  card('location','Tower','castle',[links('keeper','Keeper','character'),text('access','Entry')],[
    ['Approach','What can be seen from the road?'],['Ascent','What guards the stairs?'],['Summit','What is kept on the highest floor?']]),
  card('location','Academy','book-open',[text('discipline','Discipline'),links('masters','Masters','character')],[
    ['Admission','How can an outsider gain entry?'],['Instruction','What can the party learn here?'],['Forbidden studies','Which research has been sealed away?']]),
  card('location','Swamp','trees',[text('footing','Footing'),risk],[
    ['Waterline','How does the path change with the rains?'],['Signs','What do the lights in the reeds mean?'],['Refuge','Where can travellers sleep above the water?']]),
  card('location','Desert','wind',[text('climate','Climate'),links('oases','Oases','location')],[
    ['Navigation','What guides travellers after dark?'],['Water','Who controls the wells?'],['Buried secrets','What has the last storm uncovered?']]),
  card('location','Lake','waves',[text('depth','Depth'),links('shores','Shores','location')],[
    ['Shore','Who lives along the water?'],['Crossing','What does the ferryman fear?'],['Depths','What appears when the water recedes?']]),
  card('location','Sea','ship',[links('ports','Ports','location'),text('currents','Currents')],[
    ['Passage','Which routes are safe this season?'],['Fleets','Who claims these waters?'],['Peril','What keeps sailors away from the open sea?']]),
  card('location','Pass','mountain',[links('endpoints','Connects','location'),text('season','Open season')],[
    ['Approach','What warns travellers that the pass is closing?'],['Chokepoint','Who holds the narrowest point?'],['Detour','What is the cost of going around?']]),
  card('location','Portal','orbit',[links('destination','Destination','location'),text('key','Key')],[
    ['Threshold','What betrays the hidden doorway?'],['Activation','What opens it and for how long?'],['Return','What changes on the way back?']]),
  card('location','Crypt','skull',[links('interred','Interred','character'),risk],[
    ['Seal','What forbids entry?'],['Burials','What story do the inscriptions tell?'],['Guardians','What wakes if the dead are disturbed?']]),
  card('location','Lair','paw-print',[links('denizens','Denizens','creature'),risk],[
    ['Tracks','What marks the edge of the territory?'],['Den','Where does the creature retreat?'],['Hoard','What does it guard most fiercely?']]),
  card('location','Shrine','star',[links('deity','Dedicated to'),text('offering','Offering')],[
    ['Sign','How do pilgrims recognise this place?'],['Rite','What must a visitor offer?'],['Answer','How does the shrine respond?']]),
  card('location','Demiplane','sparkles',[links('creator','Creator','character'),links('portals','Portals','location')],[
    ['Boundary','What happens at the edge of this place?'],['Law','Which rule of reality has changed?'],['Escape','What opens the way out?']]),
  card('location','Kingdom','crown',[links('ruler','Rulers','character'),links('capital','Capital','location')],[
    ['Realm','Where do the borders lie?'],['Rule','Who exercises power in practice?'],['Conflicts','What threatens the realm?']]),
  card('location','City','castle',[text('population','Population'),links('districts','Districts','location')],[
    ['Arrival','What dominates the skyline?'],['Districts','Where do visitors find help, trade or danger?'],['Power','Who controls the streets?']]),
  card('location','Hamlet','tent',[text('livelihood','Livelihood'),links('locals','Residents','character')],[
    ['Approach','How do travellers first notice this place?'],['Households','Who welcomes strangers?'],['Trouble','What has disturbed the routine?']]),
  card('location','Town','house',[text('market','Market day'),links('services','Local services','location')],[
    ['Town square','What is happening when the party arrives?'],['Services','Where can they rest, trade or gather news?'],['Rumours','What are the townsfolk talking about?']]),
  card('species','','dna',[text('size','Typical size'),links('kin','Related species','species')],[
    ['Traits','Which traits are shared and which vary between individuals?'],['Communities','Where and how do different groups live?'],['Origins','Which stories explain their origins?']]),
];


// Adapted from TheBadDM's Campaign and One-Shot vaults. Keep only editable
// Markdown here. Dates, links and encounters use the native session controls.
export const sessionLayouts: Template[] = [
  {
    id: 'campaign-session', name: 'Campaign session', typeId: 'session', icon: 'book-open',
    description: 'Plan your next session: last time’s loose ends, a strong start, scenes and clues.',
    body: g([
      ['Quest Board', 'Which open quest needs attention tonight? Link it and name the next decision.'],
      ['Party Review', 'Give each character one opportunity or complication tied to a personal goal.'],
      ['Strong Start', 'What interrupts the party before anyone can settle in?'],
    ]) + '> [!read-aloud] Opening\n> \n\n' + g([
      ['Major Scenes', 'One or two likely scenes. Where are they, who wants what, and what might go wrong?'],
      ['Minor Scenes', 'Keep a short encounter or discovery ready for an unexpected detour.'],
      ['Secrets and Clues', 'List a few discoveries the party can make anywhere. Check them off as they surface.'],
      ['NPCs', 'Who might appear? Give each a motive and a memorable detail.'],
      ['Locations', 'Link each place and jot down three things the party will notice.'],
      ['Downtime', 'What changed between sessions? Who finished a project or called in a favour?'],
      ['Monsters', 'Link likely foes and note what might end a fight early.'],
      ['Rewards', 'What treasure, information or favour could change hands?'],
      ['Log', 'Record decisions, new names and what the party took away.'],
      ['Next Time', 'Where did you stop? What did the players decide to do next?'],
    ]),
  },
  {
    id: 'one-shot', name: 'One-shot', typeId: 'session', subtype: 'One-shot', icon: 'hourglass',
    description: 'Plan an adventure that starts and ends in one evening, with a time for each scene.',
    fields: [{key:'setting',label:'Setting',kind:'link',ref:'location'},text('levels','Levels'),text('length','Duration')],
    body: g([
      ['Premise', 'What is the job, why does the party care, and how long do they have?'],
    ]) + '> [!secret]- Background\n> \n\n' + g([
      ['Opening Scene', 'Start with an immediate threat or decision. What do the players see?'],
    ]) + '> [!read-aloud] Opening\n> \n\n' + g([
      ['Escalation', 'What will the opposition do at the start, midway through and at the climax if nobody intervenes?'],
      ['Scenes', 'Allow three to five scenes. Give each a time limit and mark one you can cut.'],
    ]) + '| Scene | Minutes | Location | Clue or complication |\n| --- | --- | --- | --- |\n| 1 | | | |\n| 2 | | | |\n| 3 | | | |\n\n' + g([
      ['Climax', 'What stands in the way? Plan the opposition’s tactics, the reward and both possible endings.'],
      ['Key NPCs', 'Who can help or hinder? Note a distinctive detail, what they know and any relevant DC.'],
      ['Secrets and Clues', 'What could the party discover along more than one route?'],
      ['Puzzle', 'If there is a puzzle, give two ways to solve it and a way forward on failure.'],
      ['Session Log', 'Record the choices that mattered, the spoils and how the adventure ended.'],
    ]),
  },
];

export const BUILTIN_TEMPLATES: Template[] = [
  ...cardTemplates,
  {
    id: 'flora', name: 'Flora', typeId: 'ecology', subtype: 'Flora', icon: 'leaf',
    description: 'A field guide to a plant or fungus, from first sight to harvest.',
    fields: [links('habitat', 'Found in', 'location'), text('season', 'In season'), rarity, links('fauna', 'Wildlife'), links('uses', 'Used in', 'item')],
    body: g([
      ['Identification', 'What catches the eye from the trail? What gives away a lookalike?'],
      ['Habitat', 'Where does it thrive? What changes when it flowers or fruits?'],
      ['Gathering', 'What can be taken safely? Describe the method, check, yield and cost of a mistake.'],
      ['Uses', 'Which part is valuable? Who buys it and how do they prepare it?'],
      ['Ecology', 'What pollinates, eats or shelters in it? What disappears if it is overharvested?'],
    ]),
  },
  {
    id: 'fauna', name: 'Fauna', typeId: 'ecology', subtype: 'Fauna', icon: 'paw-print',
    description: 'Run a wildlife encounter from tracks, habits and reactions.',
    fields: [links('habitat','Habitat','location'),text('size', 'Size'), text('active', 'Active hours'), text('diet', 'Diet'), links('range', 'Other habitats', 'location'), links('food', 'Food sources'), links('predators', 'Predators', 'creature')],
    body: g([
      ['Tracks', 'What can the party hear, smell or find before they see the animal?'],
      ['First contact', 'What is it doing? How close can someone get before it reacts?'],
      ['Behaviour', 'What calms it, provokes it or makes it flee? How does it protect its young?'],
      ['Range', 'How does its movement follow food and seasons?'],
      ['Local knowledge', 'What do guides know about it? Who wants it protected or driven away?'],
    ]),
  },
  {
    id: 'region', name: 'Region', typeId: 'location', subtype: 'Region', icon: 'map',
    description: 'A stretch of land to travel through, with its landmarks and wildlife.',
    fields: [text('climate', 'Climate'), risk, links('flora', 'Flora'), links('fauna', 'Fauna'), links('routes', 'Routes', 'location')],
    body: g([
      ['Crossing the border', 'What changes underfoot, overhead and in the distance?'],
      ['Travel', 'What is the fastest crossing? Where can the party rest safely?'],
      ['Field notes', 'Which seasonal signs point to water, food or danger?'],
      ['Pressure points', 'Who competes for which resource? Where might travellers get involved?'],
    ]),
  },
  {
    id: 'poi', name: 'Point of interest', typeId: 'location', subtype: 'Landmark', icon: 'map-pin',
    description: 'One small spot on the map that the party can look into in a few minutes.',
    fields: [risk, links('nearby', 'Nearby', 'location'), links('leads', 'Leads to', 'quest')],
    body: g([
      ['Approach', 'What is visible from a distance? How can the party reach it?'],
      ['On inspection', 'What can anyone notice, and what takes closer examination?'],
      ['Disturbance', 'What happens when someone interacts with it? Where does the trail lead?'],
    ]),
  },
  {
    id: 'affliction', name: 'Affliction', typeId: 'lore', subtype: 'Affliction', icon: 'skull',
    description: 'A curse, illness or poison: its signs, what it does and how to cure it.',
    fields: [text('spread', 'Exposure'), text('save', 'Saving throw'), links('cure', 'Remedies'), links('origin', 'Sources')],
    body: g([
      ['Symptoms', 'What would a companion notice first? What confirms the diagnosis?'],
      ['Progression', 'When does the condition change? Give the effect and recovery trigger at each stage.'],
      ['Treatment', 'What offers relief? What ends it permanently, and where can that be found?'],
    ]),
  },
  {
    id: 'ancestry', name: 'Ancestry', typeId: 'lore', subtype: 'Ancestry', icon: 'users',
    description: 'Where a people come from, how they live and how their communities differ.',
    fields: [text('size', 'Size'), text('lifespan', 'Lifespan'), links('homeland', 'Homelands', 'location'), links('languages', 'Languages', 'lore')],
    body: g([
      ['Physical traits', 'Which traits vary between individuals? What changes with age?'],
      ['Communities', 'How do different communities tell their origin stories?'],
      ['Everyday life', 'How do homes, clothing and work reflect local needs?'],
      ['Playing a character', 'What questions would help a player build a personal connection?'],
    ]),
  },
  {
    id: 'language', name: 'Language', typeId: 'lore', subtype: 'Language', icon: 'feather',
    description: 'A language, with names and phrases to use when you speak as someone.',
    fields: [text('script', 'Script'), links('known_by', 'Speakers'), links('origin', 'Origin'), links('texts', 'Written works')],
    body: g([
      ['Pronunciation', 'Which sounds and stresses make it recognisable?'],
      ['Names', 'How are names formed? What does a title or suffix tell a listener?'],
      ['At the table', 'Give a greeting, a warning and a farewell with translations.'],
      ['Writing', 'Where might the party encounter a sample and who can translate it?'],
    ]),
  },
  {
    id: 'festival', name: 'Festival', typeId: 'event', subtype: 'Festival', icon: 'star',
    description: 'A calendar event with customs, a schedule and ways to join in.',
    fields: [links('hosts', 'Hosts'), links('honours', 'In honour of'), text('recurrence', 'Recurs')],
    body: g([
      ['Arrival', 'What sounds, smells or crowds announce the occasion?'],
      ['Order of events', 'What opens the festival, what draws the crowd, and how does it end?'],
      ['Taking part', 'What can players try? What does a local consider disrespectful?'],
      ['Aftermath', 'Who gains or loses something by the end of the day?'],
    ]),
  },
  {
    id: 'recipe', name: 'Recipe', typeId: 'item', subtype: 'Consumable', icon: 'sparkles',
    description: 'How to make something: its ingredients, the steps and what it does.',
    fields: [links('ingredients', 'Ingredients'), text('tools', 'Tools'), text('time', 'Preparation time'), text('yield', 'Yield'), links('teachers', 'Taught by', 'character')],
    body: g([
      ['Finished form', 'How can the party recognise a successful batch?'],
      ['Preparation', 'What quantities are needed? Which step depends on timing or skill?'],
      ['Effect', 'How is it used? Give the duration, limits and interactions.'],
      ['Variations', 'What substitutions work, and how do they change the result?'],
    ]),
  },
  {
    id: 'plane', name: 'Plane of existence', typeId: 'location', subtype: 'Plane', icon: 'globe',
    description: 'A whole other realm with its own laws, and the ways in and out.',
    fields: [links('portals', 'Thresholds', 'location'), text('time_flow', 'Passage of time'), links('residents', 'Inhabitants'), risk],
    body: g([
      ['Crossing over', 'What opens the way? What tells travellers they have arrived?'],
      ['Laws of the realm', 'What behaves differently here? How can players discover each rule safely?'],
      ['Powers', 'Who can offer shelter or passage? What do they ask in return?'],
      ['Getting home', 'What is needed to leave? What follows travellers back?'],
    ]),
  },
  {
    id: 'mystery', name: 'Mystery', typeId: 'quest', subtype: 'Mystery', icon: 'search',
    description: 'Something for the party to work out, with several clues that lead to the answer.',
    fields: [links('witnesses', 'Witnesses', 'character'), links('evidence', 'Evidence', 'item'), links('sites', 'Investigation sites', 'location')],
    body: g([
      ['Opening question', 'What feels wrong? What can the party investigate immediately?'],
      ['Witnesses', 'What did each witness perceive, and what did they misunderstand?'],
      ['Clue paths', 'For each deduction, list independent clues and where to find them.'],
      ['Resolution', 'What choices open up when the party understands the situation?'],
    ]) + '> [!secret]- What really happened\n> ',
  },
  ...sessionLayouts,
  {
    id: 'scene', name: 'Playable scene', typeId: 'session', subtype: 'Scene', icon: 'swords',
    description: 'One scene to run at the table: how it opens, who’s there and how it might end.',
    fields: [links('locations', 'Locations', 'location'), links('cast', 'Cast', 'character'), links('creatures', 'Creatures', 'creature'), links('next', 'Possible exits')],
    body: '> [!read-aloud] Opening\n> \n\n' + g([
      ['At stake', 'What is changing right now? What happens if nobody intervenes?'],
      ['Cast', 'What does each participant want in this moment?'],
      ['Ways through', 'What can be negotiated, discovered, bypassed or fought?'],
      ['Exits', 'Which choice points to which person, place or scene?'],
    ]) + '> [!secret]- Behind the screen\n> ',
  },
  {
    id: 'roll-table', name: 'Roll table', typeId: 'lore', subtype: 'Roll table', icon: 'list-ordered',
    description: 'A list you roll on, such as names or weather. Sidekick can roll it for you.',
    body: g([
      ['Results', 'Write one bullet per result, or use a Markdown table with a dice column and non-overlapping ranges.'],
    ]) + '- ',
  },
  {
    id: 'npc-quick', name: 'Quick NPC', typeId: 'character', subtype: 'NPC',
    description: 'A short page for anyone the party meets, with just enough to play them tonight.',
    body: g([
      ['At the Table', 'How do they look and sound in one line? What will the players notice first?'],
      ['Wants', 'What do they want right now, and what will they do to get it?'],
      ['Connections', 'Who do they know? Link the people and places.'],
    ]),
  },
  {
    id: 'villain', name: 'Villain', icon:'skull', typeId: 'character', subtype: 'Villain',
    description: 'A threat with a plan that moves without the party.',
    body: g([
      ['Goal', 'What do they want, and why do they think they deserve it?'],
      ['Plan', 'What are the steps of their plan? What happens if nobody stops them?'],
      ['Methods', 'How do they act: who works for them, what resources do they use?'],
      ['Weakness', 'What could the party use against them?'],
      ['Connections', 'Who is tied to them? Link people, factions and places.'],
    ]),
  },
  {
    id: 'settlement', name: 'Settlement', icon:'house', fields:[text('population','Population'),text('trade','Trade'),links('leaders','Leaders','character')], typeId: 'location', subtype: 'Settlement',
    description: 'Any place where people live, with streets to walk, people to meet and trouble to find.',
    body: g([
      ['At a Glance', 'What do travellers see, hear and smell as they arrive?'],
      ['Who Runs It', 'Who is in charge, and who really holds the power?'],
      ['Points of Interest', 'Which places will the party visit? A line each, linked.'],
      ['Trouble', 'What problem is brewing here right now?'],
    ]),
  },
  {
    id: 'shop', name: 'Shop', icon:'store', typeId: 'location', subtype: 'Shop',
    description: 'A place to buy, sell, eat and hear rumours.',
    body: g([
      ['First Impression', 'What does it look and smell like inside? Who greets the party?'],
      ['For Sale', 'What can they buy here, and what is special or strange about it?'],
      ['Rumours', 'What gossip can the party overhear?'],
    ]),
  },
  {
    id: 'dungeon', name: 'Dungeon', icon:'castle', typeId: 'location', subtype: 'Dungeon',
    description: 'A place to explore with dangers and rewards.',
    body: g([
      ['History', 'Who built it, and what happened to them?'],
      ['Who Lives Here Now', 'What creatures or factions are inside, and how do they get along?'],
      ['Areas', 'List the key rooms or areas with one line each.'],
      ['Treasure', 'What rewards are hidden here, and where?'],
    ]),
  },
  {
    id: 'faction', name: 'Faction', typeId: 'faction',
    description: 'Any group with its own goals, members and enemies. Use it when no other kind fits.',
    body: g([
      ['Goals', 'What does the group want, publicly and secretly?'],
      ['Members', 'Who leads it, and who are the faces the party will meet?'],
      ['Allies and Enemies', 'Who do they work with, and who do they oppose?'],
      ['Resources', 'What can they bring to bear: money, magic, soldiers, secrets?'],
    ]),
  },
  {
    id: 'quest', name: 'Quest log', typeId: 'quest',
    description: 'A job or goal for the party: who asked, what to do and what they get for it.',
    body: g([
      ['Hook', 'How does the party hear about it, and why should they care?'],
      ['Goal', 'What does success look like?'],
      ['Leads', 'Where can the party go to make progress? Link places and people.'],
      ['Reward', 'What do they get, and what changes if they fail?'],
    ]),
  },
  {
    id: 'session', name: 'Session log', typeId: 'session',
    description: 'A record of a session you’ve played: what happened, rewards and where to begin next.',
    body: SESSION_BODY,
  },
  {
    id: 'item', name: 'Magic item', typeId: 'item',
    description: 'A magic item: what it looks like, what it does and where it came from.',
    body: g([
      ['Description', 'What does it look and feel like?'],
      ['Properties', 'What does it do at the table? Rarity, attunement, charges.'],
      ['History', 'Who made it, and who has owned it?'],
    ]),
  },
  {
    id: 'creature', name: 'Creature', typeId: 'creature',
    description: 'A monster or animal: how it looks, lives, hunts and fights.',
    body: g([
      ['Appearance', 'What do the players see first?'],
      ['Behaviour', 'How does it act when it is not fighting? What makes it flee?'],
      ['Habitat', 'Where does it live? Link places.'],
      ['In Combat', 'What makes a fight with it memorable?'],
    ]),
  },
  {
    id: 'event', name: 'Historic event', typeId: 'event',
    description: 'Something that happened in your world. Give it a date to see it on the Timeline.',
    body: g([
      ['What Happened', 'Describe the event in a few lines.'],
      ['Who Was There', 'Link the people and factions involved.'],
      ['What Changed', 'How is the world different because of it?'],
    ]),
  },
  {
    id: 'deity', name: 'Deity or spirit', typeId: 'lore', subtype: 'Religion',
    description: 'A god, spirit or power that people worship, and how they worship it.',
    body: g([
      ['Domain', 'What do they rule over or care about?'],
      ['Worship', 'How do people honour them? Who are the faithful?'],
      ['Symbols', 'What signs, colours or places are theirs?'],
    ]),
  },
// A card named after its kind is explained the same way wherever you pick it.
].map((t) => ({ ...t, description: kindHelp(t.typeId, t.name) || t.description }));

export function templatesFor(typeId: string | null, custom: Template[]): Template[] {
  const all = [...custom, ...BUILTIN_TEMPLATES];
  return typeId ? all.filter((t) => t.typeId === typeId) : all;
}

export function sessionDefaults(template: Template,day:string,now=new Date()){
  if(template.custom||!sessionLayouts.some(t=>t.id===template.id))return {};
  const date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  return {status:'Planned',date,'fc-date':day};
}

export function templateProps(template: Template) {
  const fields = (template.fields ?? []).map((f) => ({ ...f, ...(f.options ? { options: [...f.options] } : {}) }));
  return fields.length ? { _fields: fields } : {};
}

/** The starter type still supplies its own fields. Only page-specific additions are optional. */
export function customiseTemplate(t: Template, sections: number[], keys: string[], blocks: string[]): Template {
  const body = joinSections(splitSections(t.body).filter((s, i) => !s.heading || sections.includes(i)));
  return {
    ...t,
    fields: t.fields?.filter((f) => keys.includes(f.key)),
    body: [body, ...blocks].filter(Boolean).join('\n\n'),
  };
}

export function matchesTemplate(t: Template, query: string) {
  const terms = [t.name, t.description, t.subtype, t.typeId, ...(t.fields ?? []).map((f) => f.label),
    ...splitSections(t.body).map((s) => s.heading)].join(' ').toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(word => terms.includes(word) || (t.id==='one-shot' && word==='oneshot'));
}

// ----- sections, for the guided editor -----

export interface Section {
  heading: string; // the full heading line, '' for text before the first heading
  prompt: string;
  content: string;
}

export function splitSections(body: string): Section[] {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const out: Section[] = [{ heading: '', prompt: '', content: '' }];
  let fence = false;
  const buf: string[][] = [[]];
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    if (!fence && /^#{1,3}\s/.test(line)) {
      out.push({ heading: line, prompt: '', content: '' });
      buf.push([]);
      continue;
    }
    const cur = out[out.length - 1];
    const m = PROMPT.exec(line.trim());
    if (!fence && m && cur.heading && !cur.prompt && !buf[buf.length - 1].some((l) => l.trim())) {
      cur.prompt = m[1];
      continue;
    }
    buf[buf.length - 1].push(line);
  }
  out.forEach((s, i) => (s.content = buf[i].join('\n').replace(/^\n+|\s+$/g, '')));
  return out;
}

export function joinSections(sections: Section[]): string {
  return sections
    .map((s) => {
      if (!s.heading) return s.content ? s.content + '\n\n' : '';
      return `${s.heading}\n${s.prompt ? `%%? ${s.prompt} %%\n` : ''}${s.content ? '\n' + s.content + '\n' : ''}\n`;
    })
    .join('')
    .replace(/\n{3,}$/, '\n');
}

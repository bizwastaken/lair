// Guided templates. A prompt is written `%%? question %%` under a heading:
// Obsidian and Lair's reader both hide %% comments, and the guided editor
// shows the prompt as italic placeholder text until the section is written.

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

// Use existing types so these work in saved worlds without replacing the DM's taxonomy.
export const BUILTIN_TEMPLATES: Template[] = [
  {
    id: 'flora', name: 'Flora', typeId: 'lore', subtype: 'Flora', icon: 'leaf',
    description: 'A field guide to a plant or fungus, from first sight to harvest.',
    fields: [links('habitat', 'Found in', 'location'), text('season', 'In season'), rarity, links('fauna', 'Wildlife', 'creature'), links('uses', 'Used in', 'item')],
    body: g([
      ['Identification', 'What catches the eye from the trail? What gives away a lookalike?'],
      ['Habitat & season', 'Where does it thrive? What changes when it flowers or fruits?'],
      ['Gathering', 'What can be taken safely? Describe the method, check, yield and cost of a mistake.'],
      ['Uses', 'Which part is valuable? Who buys it and how do they prepare it?'],
      ['Ecology', 'What pollinates, eats or shelters in it? What disappears if it is overharvested?'],
    ]),
  },
  {
    id: 'fauna', name: 'Fauna', typeId: 'creature', subtype: 'Fauna', icon: 'paw-print',
    description: 'Run a wildlife encounter from tracks, habits and reactions.',
    fields: [text('size', 'Size'), text('active', 'Active hours'), text('diet', 'Diet'), links('range', 'Other habitats', 'location'), links('food', 'Food sources'), links('predators', 'Predators', 'creature')],
    body: g([
      ['Signs & tracks', 'What can the party hear, smell or find before they see the animal?'],
      ['First contact', 'What is it doing? How close can someone get before it reacts?'],
      ['Behaviour', 'What calms it, provokes it or makes it flee? How does it protect its young?'],
      ['Range & diet', 'How does its movement follow food and seasons?'],
      ['Local knowledge', 'What do guides know about it? Who wants it protected or driven away?'],
    ]),
  },
  {
    id: 'region', name: 'Region & biome', typeId: 'location', subtype: 'Region', icon: 'map',
    description: 'Plan travel, landmarks and the local food web.',
    fields: [text('climate', 'Climate'), risk, links('flora', 'Flora', 'lore'), links('fauna', 'Fauna', 'creature'), links('routes', 'Routes', 'location')],
    body: g([
      ['Crossing the border', 'What changes underfoot, overhead and in the distance?'],
      ['Routes & shelters', 'What is the fastest crossing? Where can the party rest safely?'],
      ['Field notes', 'Which seasonal signs point to water, food or danger?'],
      ['Pressure points', 'Who competes for which resource? Where might travellers get involved?'],
    ]),
  },
  {
    id: 'poi', name: 'Point of interest', typeId: 'location', subtype: 'Landmark', icon: 'map-pin',
    description: 'A single map pin the party can investigate in a few minutes.',
    fields: [risk, links('nearby', 'Nearby', 'location'), links('leads', 'Leads to', 'quest')],
    body: g([
      ['Approach', 'What is visible from a distance? How can the party reach it?'],
      ['On inspection', 'What can anyone notice, and what takes closer examination?'],
      ['Disturbance', 'What happens when someone interacts with it? Where does the trail lead?'],
    ]),
  },
  {
    id: 'affliction', name: 'Affliction', typeId: 'lore', subtype: 'Affliction', icon: 'skull',
    description: 'A curse, illness or poisoning with recognisable signs and remedies.',
    fields: [text('spread', 'Exposure'), text('save', 'Saving throw'), links('cure', 'Remedies'), links('origin', 'Sources')],
    body: g([
      ['Symptoms', 'What would a companion notice first? What confirms the diagnosis?'],
      ['Progression', 'When does the condition change? Give the effect and recovery trigger at each stage.'],
      ['Treatment', 'What offers relief? What ends it permanently, and where can that be found?'],
    ]),
  },
  {
    id: 'ancestry', name: 'Ancestry', typeId: 'lore', subtype: 'Ancestry', icon: 'users',
    description: 'Origins, everyday life and differences between communities.',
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
    description: 'Names, speech patterns and phrases you can use in dialogue.',
    fields: [text('script', 'Script'), links('known_by', 'Speakers'), links('origin', 'Origin'), links('texts', 'Written works')],
    body: g([
      ['Sound & rhythm', 'Which sounds and stresses make it recognisable?'],
      ['Names', 'How are names formed? What does a title or suffix tell a listener?'],
      ['At the table', 'Give a greeting, a warning and a farewell with translations.'],
      ['Writing', 'Where might the party encounter a sample and who can translate it?'],
    ]),
  },
  {
    id: 'festival', name: 'Festival', typeId: 'event', subtype: 'Festival', icon: 'calendar-days',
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
    id: 'recipe', name: 'Recipe & brewing', typeId: 'item', subtype: 'Consumable', icon: 'sparkles',
    description: 'Connect harvests to ingredients, crafting and effects.',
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
    description: 'A realm with its own laws, thresholds and ways home.',
    fields: [links('portals', 'Thresholds', 'location'), text('time_flow', 'Passage of time'), links('residents', 'Inhabitants'), risk],
    body: g([
      ['Crossing over', 'What opens the way? What tells travellers they have arrived?'],
      ['Laws of the realm', 'What behaves differently here? How can players discover each rule safely?'],
      ['Powers & territory', 'Who can offer shelter or passage? What do they ask in return?'],
      ['Getting home', 'What is needed to leave? What follows travellers back?'],
    ]),
  },
  {
    id: 'mystery', name: 'Mystery', typeId: 'quest', subtype: 'Mystery', icon: 'search',
    description: 'Prepare several paths to a discovery without scripting the solution.',
    fields: [links('witnesses', 'Witnesses', 'character'), links('evidence', 'Evidence', 'item'), links('sites', 'Investigation sites', 'location')],
    body: g([
      ['Opening question', 'What feels wrong? What can the party investigate immediately?'],
      ['Witnesses', 'What did each witness perceive, and what did they misunderstand?'],
      ['Clue paths', 'For each deduction, list independent clues and where to find them.'],
      ['Resolution', 'What choices open up when the party understands the situation?'],
    ]) + '> [!secret]- What really happened\n> ',
  },
  {
    id: 'scene', name: 'Playable scene', typeId: 'session', subtype: 'Scene', icon: 'swords',
    description: 'Keep the opening, cast and possible exits beside your session notes.',
    fields: [links('locations', 'Locations', 'location'), links('cast', 'Cast', 'character'), links('creatures', 'Creatures', 'creature'), links('next', 'Possible exits')],
    body: '> [!read-aloud] Opening\n> \n\n' + g([
      ['At stake', 'What is changing right now? What happens if nobody intervenes?'],
      ['Cast & motives', 'What does each participant want in this moment?'],
      ['Ways through', 'What can be negotiated, discovered, bypassed or fought?'],
      ['Exits', 'Which choice points to which person, place or scene?'],
    ]) + '> [!secret]- Behind the screen\n> ',
  },
  {
    id: 'roll-table', name: 'Roll table', typeId: 'lore', subtype: 'Roll table', icon: 'list-ordered',
    description: 'Make a generator for DM Sidekick using a list or weighted table.',
    body: g([
      ['Results', 'Write one bullet per result, or use a Markdown table with a dice column and non-overlapping ranges.'],
    ]) + '- ',
  },
  {
    id: 'npc-quick', name: 'Quick NPC', typeId: 'character', subtype: 'NPC',
    description: 'Just enough to play them tonight.',
    body: g([
      ['At the Table', 'How do they look and sound in one line? What will the players notice first?'],
      ['Wants', 'What do they want right now, and what will they do to get it?'],
      ['Connections', 'Who do they know? Link the people and places.'],
    ]),
  },
  {
    id: 'villain', name: 'Villain', typeId: 'character', subtype: 'Villain',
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
    id: 'settlement', name: 'Settlement', typeId: 'location', subtype: 'Settlement',
    description: 'A town or city the party can walk around in.',
    body: g([
      ['At a Glance', 'What do travellers see, hear and smell as they arrive?'],
      ['Who Runs It', 'Who is in charge, and who really holds the power?'],
      ['Points of Interest', 'Which places will the party visit? A line each, linked.'],
      ['Trouble', 'What problem is brewing here right now?'],
    ]),
  },
  {
    id: 'shop', name: 'Shop or tavern', typeId: 'location', subtype: 'Shop',
    description: 'A place to buy, sell, eat and hear rumours.',
    body: g([
      ['First Impression', 'What does it look and smell like inside? Who greets the party?'],
      ['For Sale', 'What can they buy here, and what is special or strange about it?'],
      ['Rumours', 'What gossip can the party overhear?'],
    ]),
  },
  {
    id: 'dungeon', name: 'Dungeon', typeId: 'location', subtype: 'Dungeon',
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
    description: 'A group with goals, members and enemies.',
    body: g([
      ['Goals', 'What does the group want, publicly and secretly?'],
      ['Members', 'Who leads it, and who are the faces the party will meet?'],
      ['Allies and Enemies', 'Who do they work with, and who do they oppose?'],
      ['Resources', 'What can they bring to bear: money, magic, soldiers, secrets?'],
    ]),
  },
  {
    id: 'quest', name: 'Quest', typeId: 'quest',
    description: 'A job, mystery or goal for the party.',
    body: g([
      ['Hook', 'How does the party hear about it, and why should they care?'],
      ['Goal', 'What does success look like?'],
      ['Leads', 'Where can the party go to make progress? Link places and people.'],
      ['Reward', 'What do they get, and what changes if they fail?'],
    ]),
  },
  {
    id: 'session', name: 'Session prep', typeId: 'session',
    description: 'Lazy DM style prep with a strong start and secrets.',
    body: g([
      ['Party Review', 'Who is coming? What did they do last time, and what do they want?'],
      ['Strong Start', 'What happens in the first five minutes to get things moving?'],
      ['Scenes', 'Which scenes might happen? Keep them short, they are options not a script.'],
      ['Secrets and Clues', 'Ten short secrets the party could discover, in any order.'],
      ['Locations', 'Which places might come up? Link them.'],
      ['NPCs', 'Who might they meet? Link them.'],
      ['Monsters', 'What could they fight?'],
      ['Rewards', 'What treasure or boons could they earn?'],
    ]),
  },
  {
    id: 'item', name: 'Magic item', typeId: 'item',
    description: 'An item with a story and an effect.',
    body: g([
      ['Description', 'What does it look and feel like?'],
      ['Properties', 'What does it do at the table? Rarity, attunement, charges.'],
      ['History', 'Who made it, and who has owned it?'],
    ]),
  },
  {
    id: 'creature', name: 'Creature', typeId: 'creature',
    description: 'A monster or beast of your world.',
    body: g([
      ['Appearance', 'What do the players see first?'],
      ['Behaviour', 'How does it act when it is not fighting? What makes it flee?'],
      ['Habitat', 'Where does it live? Link places.'],
      ['In Combat', 'What makes a fight with it memorable?'],
    ]),
  },
  {
    id: 'event', name: 'Historic event', typeId: 'event',
    description: 'Something that happened, with a date on the timeline.',
    body: g([
      ['What Happened', 'Describe the event in a few lines.'],
      ['Who Was There', 'Link the people and factions involved.'],
      ['What Changed', 'How is the world different because of it?'],
    ]),
  },
  {
    id: 'deity', name: 'Deity or spirit', typeId: 'lore', subtype: 'Religion',
    description: 'A god, spirit or power people worship.',
    body: g([
      ['Domain', 'What do they rule over or care about?'],
      ['Worship', 'How do people honour them? Who are the faithful?'],
      ['Symbols', 'What signs, colours or places are theirs?'],
    ]),
  },
];

export function templatesFor(typeId: string | null, custom: Template[]): Template[] {
  const all = [...custom, ...BUILTIN_TEMPLATES];
  return typeId ? all.filter((t) => t.typeId === typeId) : all;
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
  return query.trim().toLowerCase().split(/\s+/).every((word) => terms.includes(word));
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

// Guided templates. A prompt is written `%%? question %%` under a heading:
// Obsidian and Lair's reader both hide %% comments, and the guided editor
// shows the prompt as italic placeholder text until the section is written.

export interface Template {
  id: string;
  name: string;
  typeId: string;
  subtype?: string;
  description: string;
  body: string;
  /** Saved by the user from one of their pages. */
  custom?: boolean;
}

export const PROMPT = /^%%\?\s*([\s\S]*?)\s*%%\s*$/;

const g = (sections: [string, string][]) => sections.map(([h, p]) => `## ${h}\n%%? ${p} %%\n\n`).join('');

export const BUILTIN_TEMPLATES: Template[] = [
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

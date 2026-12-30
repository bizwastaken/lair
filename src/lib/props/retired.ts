// Details the note layouts no longer offer. Notes made earlier carry their own copy
// of the layout, so an empty one is hidden there too. A saved value always shows.
import type { Field, PageType } from '../types';

const RETIRED = new Set([
  // Places: the written sections cover these, or another note already says it.
  'current/Current', 'currents/Currents', 'depth/Depth', 'elevation/Elevation', 'terrain/Terrain', 'footing/Footing',
  'climate/Climate', 'season/Open season', 'travel_time/Travel time', 'nearest_port/Nearest port', 'exports/Exports',
  'livelihood/Livelihood', 'garrison/Garrison', 'defences/Defences', 'reputation/Reputation', 'former_purpose/Former purpose',
  'discipline/Discipline', 'access/Entry', 'offering/Offering', 'time_flow/Passage of time', 'trade/Trade',
  'locals/Contacts', 'nearby/Nearby', 'leads/Leads to', 'routes/Routes', 'flora/Flora', 'fauna/Fauna', 'shores/Shores',
  'oases/Oases', 'seas/Seas', 'continents/Continents', 'planes/Planes',
  // Characters: Role, Where and the sections already say it.
  'calling/Calling', 'offer/Offer', 'offers/Can help with', 'wage/Wage', 'contest/Competing for', 'title/Title', 'office/Office',
  'craft/Craft', 'post/Post', 'rank/Rank', 'field/Field', 'cover/Cover', 'knows/Knows the way through', 'ship/Ship', 'act/Act',
  'shop/Shop', 'inn/Inn', 'work/Commissions', 'rules/Rules over', 'allies/Allies', 'spells/Spells', 'tradition/Arcane tradition',
  // Factions
  'dues/Dues', 'oath/Oath', 'rank/Ranks', 'sign/Recognisable sign', 'motto/House words', 'heirs/Heirs', 'council/Leadership',
  // Events
  'recurrence/Recurs', 'hosts/Hosts', 'honours/In honour of', 'omen/Omen', 'claimants/Rivals',
  // Items, lore and wildlife
  'weight/Weight', 'dose/Dose', 'lifespan/Lifespan', 'texts/Written works', 'active/Active hours', 'range/Other habitats',
  'food/Food sources', 'predators/Predators',
]);

/** One the DM adds by hand is `own`, and stays even when it shares a name with these. */
export const retired = (f: Field) => !f.own && RETIRED.has(f.key + '/' + f.label);

// Details that were on every note of a type.
const FROM_TYPES: Record<string, string[]> = {
  location: ['status/Status'],
  character: ['deity/Deity'],
  species: ['lifespan/Lifespan'],
};

/** The types to save without those details, once per campaign. Values in notes are left alone. */
export function fewerDetails(types: PageType[], ids: Map<string, string>): PageType[] {
  const out: PageType[] = [];
  for (const [base, gone] of Object.entries(FROM_TYPES)) {
    const type = types.find((t) => t.id === ids.get(base));
    const fields = type?.fields.filter((f) => !gone.includes(f.key + '/' + f.label) ||
      // Choices the DM changed are theirs to keep.
      (!!f.options && f.options.join() !== 'Unvisited,Visited,Destroyed'));
    if (type && fields!.length < type.fields.length) out.push({ ...type, fields: fields! });
  }
  return out;
}

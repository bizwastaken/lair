// Music folders are named by mood, such as "Pirate - Background" and "Pirate - Combat".
// Reading that lets the Soundbar jump between the calm and the fighting side of a mood.
export type Side = 'calm' | 'combat' | 'ambience';
interface Folder { key: string; name: string; channel: 'background' | 'ambience' }

const parts = (name: string) => /^(.+?)\s+-\s+(backgrounds?|combat|ambience)$/i.exec(name);
export const moodName = (g: Folder) => parts(g.name)?.[1] ?? g.name;
export const sideOf = (g: Folder): Side =>
  g.channel === 'ambience' ? 'ambience' : /combat/i.test(parts(g.name)?.[2] ?? '') ? 'combat' : 'calm';

const partner = (side: Side) => <T extends Folder>(from: T | undefined, all: T[]) =>
  from && all.find((g) => sideOf(g) === side && moodName(g) === moodName(from));
/** The combat side of a mood, if it has one. */
export const battleFor = partner('combat');
/** The calm side of a mood, if it has one. */
export const calmFor = partner('calm');

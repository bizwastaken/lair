// Music folders are named by mood, such as "Pirate - Background" and "Pirate - Combat".
// Reading that lets the Soundbar jump between the calm and the fighting side of a mood.
export type Side = 'calm' | 'combat' | 'ambience';
interface Folder { key: string; name: string; channel: 'background' | 'ambience' }

const parts = (name: string) => /^(.+?)\s+-\s+(backgrounds?|combat|ambience)$/i.exec(name);
export const moodName = (g: Folder) => parts(g.name)?.[1] ?? g.name;
export const sideOf = (g: Folder): Side =>
  g.channel === 'ambience' ? 'ambience' : /combat/i.test(parts(g.name)?.[2] ?? '') ? 'combat' : 'calm';

/** Battle music for a mood: the same mood if it has some, then a plain skirmish, then anything. */
export function battleFor<T extends Folder>(from: T | undefined, all: T[], random = Math.random): T | undefined {
  const fights = all.filter((g) => sideOf(g) === 'combat');
  return (from && fights.find((g) => moodName(g) === moodName(from)))
    ?? fights.find((g) => /skirmish/i.test(g.name))
    ?? fights[Math.floor(random() * fights.length)];
}
/** The calm side of a mood, if it has one. */
export const calmFor = <T extends Folder>(from: T | undefined, all: T[]) =>
  from && all.find((g) => sideOf(g) === 'calm' && moodName(g) === moodName(from));

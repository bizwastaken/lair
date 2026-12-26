/** The faces Sidekick can wear. The drawings live in SidekickMascot.svelte. */
export const sidekickIcons = {
  orb:'Crystal ball', wizard:'Wizard', owl:'Owl', raven:'Raven', cat:'Witch cat',
  mimic:'Mimic', d20:'D20', lantern:'Lantern', book:'Spellbook',
  dragon:'Dragon', frog:'Frog prince', bat:'Bat', knight:'Knight', mushroom:'Mushroom',
} as const;
export type SidekickIcon = keyof typeof sidekickIcons;
/** The icon saved with a world (setting `sidekickIcon`), or the crystal ball. */
export function sidekickIcon(saved: unknown): SidekickIcon {
  return typeof saved === 'string' && Object.hasOwn(sidekickIcons, saved) ? saved as SidekickIcon : 'orb';
}

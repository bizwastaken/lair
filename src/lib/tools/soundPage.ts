import type { MusicGroup, Track } from './moods';

export type SoundRow = {
  key: string;
  name: string;
} & ({ track: Track; list?: never } | { list: Track[]; track?: never });

export const PAGE_SIZE = 48;

/** Keep folder headings with their tracks, including when a folder spans pages. */
export function soundPage(groups: MusicGroup[], query: string, requested: number) {
  const term = query.toLowerCase().trim();
  const folders = groups.map(group => {
    const rows: SoundRow[] = [];
    const matches = (name: string) => !term || name.toLowerCase().includes(term);
    const all = matches(group.name);
    const song = (track: Track) => rows.push({ key: track.rel, name: track.name, track });
    for (const track of group.tracks) if (all || matches(track.name)) song(track);
    for (const list of group.playlists) {
      const whole = all || matches(list.name);
      if (whole && list.tracks.length > 1) rows.push({ key: list.key, name: list.name, list: list.tracks });
      for (const track of list.tracks) if (whole || matches(track.name)) song(track);
    }
    return { group, rows };
  });
  const count = folders.reduce((total, f) => total + f.rows.length, 0);
  const page = Math.max(0, Math.min(requested, Math.ceil(count / PAGE_SIZE) - 1));
  const start = page * PAGE_SIZE;
  const end = Math.min(count, start + PAGE_SIZE);
  let offset = 0;
  const sections = folders.flatMap(({ group, rows }) => {
    const first = Math.max(0, start - offset);
    const last = Math.min(rows.length, end - offset);
    offset += rows.length;
    return last > first ? [{ group, total: rows.length, rows: rows.slice(first, last) }] : [];
  });
  return { sections, count, start, end, page };
}

import { sound } from './audio.svelte';
import { library } from './library.svelte';
import { songsOf } from './moods';

export type Mix = { name: string; music: string[]; ambience: string[]; musicVol: number; ambienceVol: number };

/** Resolve every track before changing playback, even if the set is part of a larger scene. */
export function prepareMix(mix: Mix) {
  const tracks = new Map(library.music.flatMap(songsOf).map((t) => [t.rel, t]));
  if ([...mix.music, ...mix.ambience].some((rel) => !tracks.has(rel))) throw Error('A track in this set list is missing. Check your Soundbar folders.');
  const music = mix.music.map((rel) => tracks.get(rel)!);
  return () => {
    // Anything already playing that belongs here carries on.
    const keep = new Set([...mix.ambience, ...(music.length === 1 ? mix.music : [])]);
    for (const p of sound.playing) if (!keep.has(p.key)) sound.stop(p.key);
    sound.setVolume('background', mix.musicVol);
    sound.setVolume('ambience', mix.ambienceVol);
    if (music.length === 1) { if (!sound.isOn(music[0].rel)) sound.toggleTrack(music[0], 'background'); }
    else if (music.length) sound.toggleList('mix/' + mix.name, mix.name, music, 'background');
    for (const rel of mix.ambience) if (!sound.isOn(rel)) sound.toggleTrack(tracks.get(rel)!, 'ambience');
  };
}
